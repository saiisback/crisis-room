import{t as e}from"./jsx-runtime-BSH7i1dO.js";import{s as t}from"./Loader-UAZqxsnw-DiNA_v_s.js";import{t as n}from"./formatUnits-B6YvjXR4.js";import{i as r,o as i,r as a,t as o}from"./ethers-P5gD0HNb-e5L3iWD6.js";import{t as s}from"./getFormattedUsdFromLamports-De3U9GlO-Gx4_wxON.js";import{n as c}from"./transaction-BNTP-bFm-M5tJx8vY.js";import{d as l}from"./prepareFundingModalData-1yfxFiMS--LJtJiYF.js";var u=e(),d=({weiQuantities:e,tokenPrice:t,tokenSymbol:n})=>{let a=r(e),s=t?i(a,t):void 0,c=o(a,n);return u.jsx(m,{children:s||c})},f=({weiQuantities:e,tokenPrice:t,tokenSymbol:n})=>{let a=r(e),s=t?i(a,t):void 0,c=o(a,n);return u.jsx(m,{children:s?u.jsxs(u.Fragment,{children:[u.jsx(h,{children:`USD`}),s===`<$0.01`?u.jsxs(_,{children:[u.jsx(g,{children:`<`}),`$0.01`]}):s]}):c})},p=({quantities:e,tokenPrice:t,tokenSymbol:r=`SOL`,tokenDecimals:i=9})=>{let a=e.reduce(((e,t)=>e+t),0n),o=t&&r===`SOL`&&i===9?s(a,t):void 0,l=r===`SOL`&&i===9?c(a):`${n(a,i)} ${r}`;return u.jsx(m,{children:o?u.jsx(u.Fragment,{children:o===`<$0.01`?u.jsxs(_,{children:[u.jsx(g,{children:`<`}),`$0.01`]}):o}):l})},m=t.span`
  font-size: 14px;
  line-height: 140%;
  display: flex;
  gap: 4px;
  align-items: center;
`,h=t.span`
  font-size: 12px;
  line-height: 12px;
  color: var(--privy-color-foreground-3);
`,g=t.span`
  font-size: 10px;
`,_=t.span`
  display: flex;
  align-items: center;
`,v=e=>u.jsx(y,{href:e.chainType===`ethereum`?a(e.chainId,e.walletAddress):function(e,t){return`https://explorer.solana.com/account/${e}?chain=${t}`}(e.walletAddress,e.chainId),target:`_blank`,children:l(e.walletAddress)}),y=t.a`
  &:hover {
    text-decoration: underline;
  }
`;export{d as i,p as n,f as r,v as t};