import{o as e}from"./rolldown-runtime-CWbhGuaG.js";import{n as t,t as n}from"./jsx-runtime-BSH7i1dO.js";import{s as r}from"./Loader-UAZqxsnw-DiNA_v_s.js";import{C as i,F as a,T as o,U as s,a as c,m as l}from"./esm-MujnZWVC.js";import{m as u}from"./user-7nkkCigB-DufB_f8k.js";import{s as d}from"./useActiveWallet-KrsdQp0o-CRNSrN-P.js";import{c as f,l as p}from"./ModalHeader-Cpr12QDv-BcmcXltA.js";import{t as m}from"./PhoneCountryDropdown-ByTf_otu-B7BlNfnS.js";import{t as h}from"./Chip-CZKIKt9K-FJVUlRSq.js";var g=n(),_=e(t(),1),v=_.forwardRef(((e,t)=>{let n=u(),[r,v]=_.useState(!1),{accountType:x}=d(),[S,C]=_.useState(``),[w,T]=_.useState(e.defaultCountry??n?.intl.defaultCountry??`US`),E=c(S,w),D=i(w),O=o(w),k=s(w),A=!E,[j,M]=_.useState(!1),N=k.length,P=t=>{let n=t.target.value;T(n),C(``),e.onChange&&e.onChange({rawPhoneNumber:S,qualifiedPhoneNumber:a(S,n),countryCode:n,isValid:c(S,w)})},F=(t,n)=>{try{let r=t.replace(/\D/g,``)===S.replace(/\D/g,``)?t:D.input(t);C(r),e.onChange&&e.onChange({rawPhoneNumber:r,qualifiedPhoneNumber:a(t,n),countryCode:n,isValid:c(t,n)})}catch(e){console.error(`Error processing phone number:`,e)}},I=()=>{M(!0);let t=a(S,w);e.onSubmit({rawPhoneNumber:S,qualifiedPhoneNumber:t,countryCode:w,isValid:c(S,w)}).finally((()=>M(!1)))};return _.useEffect((()=>{if(e.defaultValue){let t=l(e.defaultValue);D.reset(),P({target:{value:t.countryCode}}),F(t.phone,t.countryCode)}}),[e.defaultValue]),g.jsxs(g.Fragment,{children:[g.jsx(y,{children:g.jsxs(b,{$callingCodeLength:N,$stacked:e.stacked,children:[g.jsx(m,{value:w,onChange:P}),g.jsx(`input`,{ref:t,id:`phone-number-input`,className:`login-method-button`,type:`tel`,placeholder:O,onFocus:()=>v(!0),onChange:e=>{F(e.target.value,w)},onKeyUp:e=>{e.key===`Enter`&&I()},value:S,autoComplete:`tel`}),x!==`phone`||r||e.hideRecent?e.stacked||e.noIncludeSubmitButton?g.jsx(`span`,{}):g.jsx(f,{isSubmitting:j,onClick:I,disabled:A,children:`Submit`}):g.jsx(h,{color:`gray`,children:`Recent`})]})}),e.stacked&&!e.noIncludeSubmitButton?g.jsx(p,{loading:j,loadingText:null,onClick:I,disabled:A,children:`Submit`}):null]})})),y=r.div`
  width: 100%;
`,b=r.label`
  --country-code-dropdown-width: calc(54px + calc(12 * ${e=>e.$callingCodeLength}px));
  --phone-input-extra-padding-left: calc(12px + calc(3 * ${e=>e.$callingCodeLength}px));
  display: block;
  position: relative;
  width: 100%;

  /* Tablet and Up */
  @media (min-width: 441px) {
    --country-code-dropdown-width: calc(52px + calc(10 * ${e=>e.$callingCodeLength}px));
  }

  && > select {
    font-size: 16px;
    height: 24px;
    position: absolute;
    margin: 13px calc(var(--country-code-dropdown-width) / 4);
    line-height: 24px;
    width: var(--country-code-dropdown-width);
    background-color: var(--privy-color-background);
    background-size: auto;
    background-position-x: right;
    cursor: pointer;

    /* Tablet and Up */
    @media (min-width: 441px) {
      font-size: 14px;
      width: var(--country-code-dropdown-width);
    }

    :focus {
      outline: none;
      box-shadow: none;
    }
  }

  && > input {
    font-size: 16px;
    line-height: 24px;
    color: var(--privy-color-foreground);

    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;

    padding: 12px 88px 12px
      calc(var(--country-code-dropdown-width) + var(--phone-input-extra-padding-left));
    padding-right: ${e=>e.$stacked?`16px`:`88px`};
    flex-grow: 1;
    background: var(--privy-color-background);
    border: 1px solid var(--privy-color-foreground-4);
    border-radius: var(--privy-border-radius-md);
    width: 100%;

    :focus {
      outline: none;
      border-color: var(--privy-color-accent);
    }

    :autofill,
    :-webkit-autofill {
      background: var(--privy-color-background);
    }

    /* Tablet and Up */
    @media (min-width: 441px) {
      font-size: 14px;
      padding-right: 78px;
    }
  }

  && > :last-child {
    right: 16px;
    position: absolute;
    top: 50%;
    transform: translate(0, -50%);
  }

  && > button:last-child {
    right: 0;
    line-height: 24px;
    padding: 13px 17px;

    :focus {
      outline: none;
      border-color: var(--privy-color-accent);
    }
  }

  && > input::placeholder {
    color: var(--privy-color-foreground-3);
  }
`;export{v as t};