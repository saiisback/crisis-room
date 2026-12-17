// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title Crisis Room / Equity Wars
/// @notice Event credits (EC) plus a sealed-bid book. Investors sign a commitment with
/// their wallet; a relayer pays gas. Amounts stay hidden until bidding is closed, then
/// every bid is opened against its commitment and the round 3 rules are checked again here.
contract EquityWars {
    string public constant name = "Crisis Room Equity Credits";
    string public constant symbol = "EC";
    uint8 public constant decimals = 0;
    uint256 public constant MIN_BID = 500;
    uint256 public constant STEP = 100;
    uint256 public constant MAX_WALLET = 15_000;

    enum Window { None, Open, Locked }
    struct Investor { bool funded; uint16 teamId; uint64 start; uint64 balance; } // teamId 0 = judge
    struct Bid { bytes32 commitment; uint64 nonce; uint64 amount; bool opened; bool voided; }
    struct Commit { address investor; uint16 target; bytes32 commitment; uint64 nonce; bytes sig; }
    struct Opening { address investor; uint16 target; uint64 amount; bytes32 salt; }

    address public immutable owner;
    bytes32 public immutable DOMAIN_SEPARATOR;
    bytes32 public constant BID_TYPEHASH =
        keccak256("SealedBid(address investor,uint16 target,bytes32 commitment,uint64 nonce)");

    uint256 public totalSupply;
    uint16 public openTarget;
    bool public biddingClosed;
    bytes32 public resultHash;
    mapping(address => Investor) public investors;
    mapping(uint16 => Window) public windows;
    mapping(address => mapping(uint16 => Bid)) public bids;
    mapping(uint16 => uint256) public judgeRaised;
    mapping(uint16 => uint256) public teamRaised;

    event Transfer(address indexed from, address indexed to, uint256 value);
    event WindowChanged(uint16 indexed target, Window state);
    event BidSealed(address indexed investor, uint16 indexed target, bytes32 commitment, uint64 nonce);
    event BidOpened(address indexed investor, uint16 indexed target, uint256 amount);
    event BidVoided(address indexed investor, uint16 indexed target, bool voided, string reason);
    event BiddingClosed();
    event ResultPublished(bytes32 resultHash, uint16[] ranking);

    modifier onlyOwner() { require(msg.sender == owner, "not organiser"); _; }

    constructor() {
        owner = msg.sender;
        DOMAIN_SEPARATOR = keccak256(abi.encode(
            keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)"),
            keccak256("CrisisRoom"), keccak256("1"), block.chainid, address(this)));
    }

    /// EC is readable like any ERC-20 but cannot be traded between participants.
    function balanceOf(address a) external view returns (uint256) {
        return a == address(this) ? totalSupply - _held : investors[a].balance;
    }
    uint256 private _held; // credits still in investor wallets
    function transfer(address, uint256) external pure returns (bool) { revert("EC is non-transferable"); }
    function transferFrom(address, address, uint256) external pure returns (bool) { revert("EC is non-transferable"); }
    function approve(address, uint256) external pure returns (bool) { revert("EC is non-transferable"); }
    function allowance(address, address) external pure returns (uint256) { return 0; }

    function fund(address[] calldata who, uint16[] calldata teamIds, uint64[] calldata amounts) external onlyOwner {
        require(!biddingClosed, "bidding closed");
        require(who.length == teamIds.length && who.length == amounts.length, "length");
        for (uint256 i; i < who.length; i++) {
            require(!investors[who[i]].funded, "already funded");
            require(amounts[i] <= MAX_WALLET && amounts[i] % STEP == 0, "bad amount");
            investors[who[i]] = Investor(true, teamIds[i], amounts[i], amounts[i]);
            totalSupply += amounts[i];
            _held += amounts[i];
            emit Transfer(address(0), who[i], amounts[i]);
        }
    }

    function openWindow(uint16 target) external onlyOwner {
        require(!biddingClosed && openTarget == 0 && target != 0, "window busy");
        require(windows[target] == Window.None, "already pitched");
        windows[target] = Window.Open;
        openTarget = target;
        emit WindowChanged(target, Window.Open);
    }

    function lockWindow(uint16 target) external onlyOwner {
        require(windows[target] == Window.Open, "not open");
        windows[target] = Window.Locked;
        openTarget = 0;
        emit WindowChanged(target, Window.Locked);
    }

    /// @notice Anyone may relay; only the investor's signature counts.
    function commit(Commit[] calldata cs) external {
        for (uint256 i; i < cs.length; i++) {
            Commit calldata c = cs[i];
            Investor storage v = investors[c.investor];
            require(windows[c.target] == Window.Open, "window closed");
            require(v.funded, "not an investor");
            require(v.teamId != c.target, "self-investment");
            Bid storage b = bids[c.investor][c.target];
            require(c.nonce == b.nonce + 1, "stale bid");
            bytes32 digest = keccak256(abi.encodePacked("\x19\x01", DOMAIN_SEPARATOR,
                keccak256(abi.encode(BID_TYPEHASH, c.investor, c.target, c.commitment, c.nonce))));
            require(_recover(digest, c.sig) == c.investor, "bad signature");
            b.commitment = c.commitment;
            b.nonce = c.nonce;
            emit BidSealed(c.investor, c.target, c.commitment, c.nonce);
        }
    }

    function closeBidding() external onlyOwner {
        require(openTarget == 0 && !biddingClosed, "window open");
        biddingClosed = true;
        emit BiddingClosed();
    }

    /// @notice Openings must be in pitch order so the 30% cap sees the balance at bid time.
    function open(Opening[] calldata os) external onlyOwner {
        require(biddingClosed && resultHash == 0, "still sealed");
        for (uint256 i; i < os.length; i++) {
            Opening calldata o = os[i];
            Bid storage b = bids[o.investor][o.target];
            Investor storage v = investors[o.investor];
            require(b.commitment != 0 && !b.opened, "nothing to open");
            require(keccak256(abi.encode(address(this), o.investor, o.target, o.amount, o.salt)) == b.commitment, "commitment mismatch");
            require(o.amount >= MIN_BID && o.amount % STEP == 0, "bad amount");
            require(uint256(o.amount) * 10 <= uint256(v.balance) * 3, "over 30% cap");
            b.opened = true;
            b.amount = o.amount;
            _take(v, o.investor, o.target, o.amount);
            emit BidOpened(o.investor, o.target, o.amount);
        }
    }

    function setVoided(address investor, uint16 target, bool voided, string calldata reason) external onlyOwner {
        Bid storage b = bids[investor][target];
        require(b.opened && b.voided != voided && resultHash == 0, "cannot change bid");
        Investor storage v = investors[investor];
        b.voided = voided;
        if (voided) {
            v.balance += b.amount;
            _held += b.amount;
            if (v.teamId == 0) judgeRaised[target] -= b.amount; else teamRaised[target] -= b.amount;
            emit Transfer(address(this), investor, b.amount);
        } else {
            require(v.balance >= b.amount, "no borrowing");
            _take(v, investor, target, b.amount);
        }
        emit BidVoided(investor, target, voided, reason);
    }

    function publishResult(bytes32 hash, uint16[] calldata ranking) external onlyOwner {
        require(biddingClosed && resultHash == 0 && hash != 0, "already final");
        resultHash = hash;
        emit ResultPublished(hash, ranking);
    }

    function _take(Investor storage v, address investor, uint16 target, uint64 amount) private {
        v.balance -= amount;
        _held -= amount;
        if (v.teamId == 0) judgeRaised[target] += amount; else teamRaised[target] += amount;
        emit Transfer(investor, address(this), amount);
    }

    function _recover(bytes32 digest, bytes calldata sig) private pure returns (address) {
        require(sig.length == 65, "bad signature");
        bytes32 s = bytes32(sig[32:64]);
        require(uint256(s) <= 0x7FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF5D576E7357A4501DDFE92F46681B20A0, "bad signature");
        uint8 v = uint8(sig[64]);
        address a = ecrecover(digest, v < 27 ? v + 27 : v, bytes32(sig[0:32]), s);
        require(a != address(0), "bad signature");
        return a;
    }
}
