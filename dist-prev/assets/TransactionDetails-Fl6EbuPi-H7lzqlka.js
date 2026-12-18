import{o as e}from"./rolldown-runtime-CWbhGuaG.js";import{n as t,t as n}from"./jsx-runtime-BSH7i1dO.js";import{s as r}from"./Loader-UAZqxsnw-DiNA_v_s.js";import{i,r as a,t as o}from"./WalletLink-YXc-MpwU-Dzkt3YE8.js";import{t as s}from"./ethers-P5gD0HNb-e5L3iWD6.js";import{t as c}from"./Layouts-CaU-iybi-D-m356hk.js";import{t as l}from"./ChevronDownIcon-oZCQfYjX.js";import{m as u}from"./user-7nkkCigB-DufB_f8k.js";var d=n(),f=e(t(),1),p=({label:e,children:t,valueStyles:n})=>d.jsxs(m,{children:[d.jsx(`div`,{children:e}),d.jsx(h,{style:{...n},children:t})]}),m=r.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;

  > :first-child {
    color: var(--privy-color-foreground-3);
    text-align: left;
  }

  > :last-child {
    color: var(--privy-color-foreground-2);
    text-align: right;
  }
`,h=r.div`
  font-size: 14px;
  line-height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--privy-border-radius-full);
  background-color: var(--privy-color-background-2);
  padding: 4px 8px;
`,g=({gas:e,tokenPrice:t,tokenSymbol:n})=>d.jsxs(c,{style:{paddingBottom:`12px`},children:[d.jsxs(v,{children:[d.jsx(b,{children:`Est. Fees`}),d.jsx(`div`,{children:d.jsx(a,{weiQuantities:[BigInt(e)],tokenPrice:t,tokenSymbol:n})})]}),t&&d.jsx(y,{children:`${s(BigInt(e),n)}`})]}),_=({value:e,gas:t,tokenPrice:n,tokenSymbol:r})=>{let i=BigInt(e??0)+BigInt(t);return d.jsxs(c,{children:[d.jsxs(v,{children:[d.jsx(b,{children:`Total (including fees)`}),d.jsx(`div`,{children:d.jsx(a,{weiQuantities:[BigInt(e||0),BigInt(t)],tokenPrice:n,tokenSymbol:r})})]}),n&&d.jsx(y,{children:s(i,r)})]})},v=r.div`
  display: flex;
  flex-direction: row;
  justify-content: space-between;
  align-items: center;
  padding-top: 4px;
`,y=r.div`
  display: flex;
  flex-direction: row;
  height: 12px;

  font-size: 12px;
  line-height: 12px;
  color: var(--privy-color-foreground-3);
  font-weight: 400;
`,b=r.div`
  font-size: 14px;
  line-height: 22.4px;
  font-weight: 400;
`,x=f.createContext(void 0),S=f.createContext(void 0),C=({defaultValue:e,children:t})=>{let[n,r]=f.useState(e||null);return d.jsx(x.Provider,{value:{activePanel:n,togglePanel:e=>{r(n===e?null:e)}},children:d.jsx(O,{children:t})})},w=({value:e,children:t})=>{let{activePanel:n,togglePanel:r}=f.useContext(x),i=n===e;return d.jsx(S.Provider,{value:{onToggle:()=>r(e),value:e},children:d.jsx(M,{isActive:i?`true`:`false`,"data-open":String(i),children:t})})},T=({children:e})=>{let{activePanel:t}=f.useContext(x),{onToggle:n,value:r}=f.useContext(S),i=t===r;return d.jsxs(d.Fragment,{children:[d.jsxs(k,{onClick:n,"data-open":String(i),children:[d.jsx(j,{children:e}),d.jsx(F,{isactive:i?`true`:`false`,children:d.jsx(l,{height:`16px`,width:`16px`,strokeWidth:`2`})})]}),d.jsx(A,{})]})},E=({children:e})=>{let{activePanel:t}=f.useContext(x),{value:n}=f.useContext(S);return d.jsx(N,{"data-open":String(t===n),children:d.jsx(P,{children:e})})},D=({children:e})=>{let{activePanel:t}=f.useContext(x),{value:n}=f.useContext(S);return d.jsx(P,{children:typeof e==`function`?e({isActive:t===n}):e})},O=r.div`
  display: flex;
  flex-direction: column;
  width: 100%;
  gap: 8px;
`,k=r.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  width: 100%;
  cursor: pointer;
  padding-bottom: 8px;
`,A=r.div`
  width: 100%;

  && {
    border-top: 1px solid;
    border-color: var(--privy-color-foreground-4);
  }
  padding-bottom: 12px;
`,j=r.div`
  font-size: 14px;
  font-weight: 500;
  line-height: 19.6px;
  width: 100%;
  padding-right: 8px;
`,M=r.div`
  display: flex;
  flex-direction: column;
  width: 100%;
  overflow: hidden;
  padding: 12px;

  && {
    border: 1px solid;
    border-color: var(--privy-color-foreground-4);
    border-radius: var(--privy-border-radius-md);
  }
`,N=r.div`
  position: relative;
  overflow: hidden;
  transition: max-height 25ms ease-out;

  &[data-open='true'] {
    max-height: 700px;
  }

  &[data-open='false'] {
    max-height: 0;
  }
`,P=r.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
  flex: 1 1 auto;
  min-height: 1px;
`,F=r.div`
  transform: ${e=>e.isactive===`true`?`rotate(180deg)`:`rotate(0deg)`};
`,I=({from:e,to:t,txn:n,transactionInfo:r,tokenPrice:a,gas:s,tokenSymbol:c})=>{let l=BigInt(n?.value||0);return d.jsx(C,{...u().render.standalone?{defaultValue:`details`}:{},children:d.jsxs(w,{value:`details`,children:[d.jsx(T,{children:d.jsxs(L,{children:[d.jsx(`div`,{children:r?.title||`Details`}),d.jsx(R,{children:d.jsx(i,{weiQuantities:[l],tokenPrice:a,tokenSymbol:c})})]})}),d.jsxs(E,{children:[d.jsx(p,{label:`From`,children:d.jsx(o,{walletAddress:e,chainId:n.chainId||1,chainType:`ethereum`})}),d.jsx(p,{label:`To`,children:d.jsx(o,{walletAddress:t,chainId:n.chainId||1,chainType:`ethereum`})}),r&&r.action&&d.jsx(p,{label:`Action`,children:r.action}),s&&d.jsx(g,{value:n.value,gas:s,tokenPrice:a,tokenSymbol:c})]}),d.jsx(D,{children:({isActive:e})=>d.jsx(_,{value:n.value,displayFee:e,gas:s||`0x0`,tokenPrice:a,tokenSymbol:c})})]})})},L=r.div`
  display: flex;
  flex-direction: row;
  justify-content: space-between;
`,R=r.div`
  flex-shrink: 0;
  padding-left: 8px;
`;export{I as t};