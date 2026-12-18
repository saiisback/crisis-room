import{o as e}from"./rolldown-runtime-CWbhGuaG.js";import{n as t,t as n}from"./jsx-runtime-BSH7i1dO.js";import{t as r}from"./x-CG8Laalj.js";import{t as i}from"./check-DzVaFL8e.js";import{s as a}from"./Loader-UAZqxsnw-DiNA_v_s.js";var o=n(),s=e(t(),1),c=a.div`
  display: flex;
  flex-direction: column;
  justify-content: flex-start;
  gap: 10px; /* 10px gap between items */
  padding-left: 8px; /* 8px indentation container */
`;a.div`
  &&& {
    margin-left: 6px; /* Center the line under the checkbox (12px/2) */
    border-left: 2px solid var(--privy-color-foreground-4);
    height: 10px; /* 10px H padding between paragraphs */
    margin-top: 0;
    margin-bottom: 0;
  }
`;var l=({children:e,variant:t=`default`,icon:n})=>{let a=()=>{switch(t){case`success`:return`var(--privy-color-icon-success)`;case`error`:return`var(--privy-color-icon-error)`;default:return`var(--privy-color-icon-muted)`}};return o.jsxs(d,{children:[o.jsx(u,{$variant:t,"data-variant":t,children:(()=>{if(n)return s.isValidElement(n)?s.cloneElement(n,{stroke:a(),strokeWidth:2}):n;switch(t){case`success`:default:return o.jsx(i,{size:12,stroke:a(),strokeWidth:3});case`error`:return o.jsx(r,{size:12,stroke:a(),strokeWidth:3})}})()}),e]})},u=a.div`
  display: flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background-color: ${({$variant:e})=>{switch(e){case`success`:return`var(--privy-color-success-bg)`;case`error`:return`var(--privy-color-error-bg)`;default:return`var(--privy-color-background-2)`}}};
  flex-shrink: 0;
`,d=a.div`
  display: flex;
  justify-content: flex-start;
  align-items: flex-start; /* Align all elements to the top */
  text-align: left;
  gap: 8px;

  && {
    a {
      color: var(--privy-color-accent);
    }
  }
`;export{l as n,c as t};