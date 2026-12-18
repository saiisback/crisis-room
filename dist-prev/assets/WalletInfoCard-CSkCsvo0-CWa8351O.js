import{o as e}from"./rolldown-runtime-CWbhGuaG.js";import{n as t,t as n}from"./jsx-runtime-BSH7i1dO.js";import{t as r}from"./check-DzVaFL8e.js";import{t as i}from"./copy-C45rB3s2.js";import{s as a}from"./Loader-UAZqxsnw-DiNA_v_s.js";import{o}from"./ModalHeader-Cpr12QDv-BcmcXltA.js";import{t as s}from"./ErrorMessage-D8VaAP5m-CIDe1kZV.js";import{t as c}from"./LabelXs-oqZNqbm_-BS6sFQnc.js";import{t as l}from"./Address-D5tC5qEI-D7Ed0SU3.js";import{t as u}from"./shared-FM0rljBt-DWtEULRS.js";var d=n(),f=e(t(),1),p=a(u)`
  && {
    padding: 0.75rem;
    height: 56px;
  }
`,m=a.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
`,h=a.div`
  display: flex;
  flex-direction: column;
  gap: 0;
`,g=a.div`
  font-size: 12px;
  line-height: 1rem;
  color: var(--privy-color-foreground-3);
`,_=a(c)`
  text-align: left;
  margin-bottom: 0.5rem;
`,v=a(s)`
  margin-top: 0.25rem;
`,y=a(o)`
  && {
    gap: 0.375rem;
    font-size: 14px;
  }
`,b=({errMsg:e,balance:t,address:n,className:a,title:o,showCopyButton:s=!1})=>{let[c,u]=f.useState(!1);return f.useEffect((()=>{if(c){let e=setTimeout((()=>u(!1)),3e3);return()=>clearTimeout(e)}}),[c]),d.jsxs(`div`,{children:[o&&d.jsx(_,{children:o}),d.jsx(p,{className:a,$state:e?`error`:void 0,children:d.jsxs(m,{children:[d.jsxs(h,{children:[d.jsx(l,{address:n,showCopyIcon:!1}),t!==void 0&&d.jsx(g,{children:t})]}),s&&d.jsx(y,{onClick:function(e){e.stopPropagation(),navigator.clipboard.writeText(n).then((()=>u(!0))).catch(console.error)},size:`sm`,children:d.jsxs(d.Fragment,c?{children:[`Copied`,d.jsx(r,{size:14})]}:{children:[`Copy`,d.jsx(i,{size:14})]})})]})}),e&&d.jsx(v,{children:e})]})};export{b as t};