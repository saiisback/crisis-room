import{o as e}from"./rolldown-runtime-CWbhGuaG.js";import{n as t,t as n}from"./jsx-runtime-BSH7i1dO.js";import{t as r}from"./check-DzVaFL8e.js";import{t as i}from"./copy-C45rB3s2.js";import{s as a}from"./Loader-UAZqxsnw-DiNA_v_s.js";var o=n(),s=e(t(),1),c=a.button`
  display: flex;
  align-items: center;
  justify-content: end;
  gap: 0.5rem;

  && {
    color: var(--privy-color-foreground);
    font-weight: 500;
  }

  svg {
    width: 0.875rem;
    height: 0.875rem;
  }
`,l=a.span`
  display: flex;
  align-items: center;
  gap: 0.25rem;
  font-size: 0.875rem;
  color: var(--privy-color-foreground-2);
`,u=a(r)`
  color: var(--privy-color-icon-success);
  flex-shrink: 0;
`,d=a(i)`
  color: var(--privy-color-icon-muted);
  flex-shrink: 0;
`;function f({children:e,iconOnly:t,value:n,hideCopyIcon:r,onCopy:i,iconSize:a=14,...f}){let[p,m]=s.useState(!1);return o.jsxs(c,{...f,onClick:()=>{navigator.clipboard.writeText(n||(typeof e==`string`?e:``)).then((()=>i?.())).catch(console.error),m(!0),setTimeout((()=>m(!1)),1500)},children:[e,` `,p?o.jsxs(l,{children:[o.jsx(u,{size:a}),` `,!t&&`Copied`]}):!r&&o.jsx(d,{size:a})]})}var p=({value:e,includeChildren:t,children:n,...r})=>{let[i,a]=s.useState(!1),f=()=>{navigator.clipboard.writeText(e).catch(console.error),a(!0),setTimeout((()=>a(!1)),1500)};return o.jsxs(o.Fragment,{children:[t?o.jsx(c,{...r,onClick:f,children:n}):o.jsx(o.Fragment,{children:n}),o.jsx(c,{...r,onClick:f,children:i?o.jsx(l,{children:o.jsx(u,{})}):o.jsx(d,{})})]})};export{f as n,p as t};