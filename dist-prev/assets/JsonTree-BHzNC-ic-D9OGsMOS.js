import{t as e}from"./jsx-runtime-BSH7i1dO.js";import{s as t}from"./Loader-UAZqxsnw-DiNA_v_s.js";var n=e(),r=({data:e})=>{let t=e=>typeof e==`object`&&e?n.jsx(a,{children:Object.entries(e).map((([e,r])=>n.jsxs(`li`,{children:[n.jsxs(`strong`,{children:[e,`:`]}),` `,t(r)]},e)))}):n.jsx(`span`,{children:String(e)});return n.jsx(`div`,{children:t(e)})},i=t.div`
  margin-top: 1.5rem;
  background-color: var(--privy-color-background-2);
  border-radius: var(--privy-border-radius-md);
  padding: 12px;
  text-align: left;
  max-height: 310px;
  overflow: scroll;
  white-space: pre-wrap;
  width: 100%;
  font-size: 0.875rem;
  font-weight: 400;
  color: var(--privy-color-foreground);
  line-height: 1.5;

  /* hide the scrollbars */
  -ms-overflow-style: none; /* Internet Explorer 10+ */
  scrollbar-width: none; /* Firefox */

  &::-webkit-scrollbar {
    display: none; /* Safari and Chrome */
  }
`,a=t.ul`
  margin-left: 12px !important;
  white-space: nowrap;

  &:first-child {
    margin-left: 0 !important;
  }

  strong {
    font-weight: 500 !important;
  }
`,o=({data:e,className:t})=>n.jsx(i,{className:t,children:n.jsx(r,{data:e})});export{i as n,o as t};