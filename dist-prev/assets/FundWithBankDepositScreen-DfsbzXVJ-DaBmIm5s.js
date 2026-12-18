import{o as e}from"./rolldown-runtime-CWbhGuaG.js";import{n as t,t as n}from"./jsx-runtime-BSH7i1dO.js";import{w as r}from"./esm-MujnZWVC.js";import{t as i}from"./esm-CG_aiq74.js";import{S as a,v as o}from"./user-7nkkCigB-DufB_f8k.js";import{t as s}from"./lib-BwbOtycN.js";import{s as c}from"./Loader-UAZqxsnw-DiNA_v_s.js";import{t as l}from"./CopyableText-CQapvaMr-DPPx7ral.js";import{i as u,n as d,r as f,t as p}from"./SelectSourceAsset-uAAUJfYl-DL8sD_1I.js";import{t as m}from"./ScreenLayout-ClU-PHsQ-CmbykgQ2.js";import{t as h}from"./circle-x-gyAiM0xT.js";import{t as g}from"./hourglass-Buh5X1cg.js";import{t as _}from"./createLucideIcon-Bv6Bwpxm.js";import{t as v}from"./check-DzVaFL8e.js";import{t as y}from"./InfoBanner-Cb3p1z12-i0Z0uk1D.js";var b=_(`user-check`,[[`path`,{d:`m16 11 2 2 4-4`,key:`9rsbq5`}],[`path`,{d:`M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2`,key:`1yyitq`}],[`circle`,{cx:`9`,cy:`7`,r:`4`,key:`nufk8`}]]),x=n(),S=e(t(),1),C=e(s(),1),w=e=>{try{return e.location.origin}catch{}},T=({data:e,onClose:t})=>x.jsx(m,{showClose:!0,onClose:t,title:`Initiate bank transfer`,subtitle:`Use the details below to complete a bank transfer from your bank.`,primaryCta:{label:`Done`,onClick:t},watermark:!1,footerText:`Exchange rates and fees are set when you authorize and determine the amount you receive. You'll see the applicable rates and fees for your transaction separately`,children:x.jsx(E,{children:(f[e.deposit_instructions.asset]||[]).map((([t,n],r)=>{let i=e.deposit_instructions[t];if(!i||Array.isArray(i))return null;let a=t===`asset`?i.toUpperCase():i,o=a.length>100?`${a.slice(0,9)}...${a.slice(-9)}`:a;return x.jsxs(D,{children:[x.jsx(O,{children:n}),x.jsx(l,{value:a,includeChildren:C.isMobile,children:x.jsx(k,{children:o})})]},r)}))})}),E=c.ol`
  border-color: var(--privy-color-border-default);
  border-width: 1px;
  border-radius: var(--privy-border-radius-mdlg);
  border-style: solid;
  display: flex;
  flex-direction: column;

  && {
    padding: 0 1rem;
  }
`,D=c.li`
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1rem 0;

  &:not(:first-of-type) {
    border-top: 1px solid var(--privy-color-border-default);
  }

  & > {
    :nth-child(1) {
      flex-basis: 30%;
    }

    :nth-child(2) {
      flex-basis: 60%;
    }
  }
`,O=c.span`
  color: var(--privy-color-foreground);
  font-kerning: none;
  font-variant-numeric: lining-nums proportional-nums;
  font-feature-settings: 'calt' off;

  /* text-xs/font-regular */
  font-size: 0.75rem;
  font-style: normal;
  font-weight: 400;
  line-height: 1.125rem; /* 150% */

  text-align: left;
  flex-shrink: 0;
`,k=c.span`
  color: var(--privy-color-foreground);
  font-kerning: none;
  font-feature-settings: 'calt' off;

  /* text-sm/font-medium */
  font-size: 0.875rem;
  font-style: normal;
  font-weight: 500;
  line-height: 1.375rem; /* 157.143% */

  text-align: right;
  word-break: break-all;
`,A=({onClose:e})=>x.jsx(m,{showClose:!0,onClose:e,icon:h,iconVariant:`error`,title:`Something went wrong`,subtitle:`We couldn't complete account setup. This isn't caused by anything you did.`,primaryCta:{label:`Close`,onClick:e},watermark:!0}),j=({onClose:e,reason:t})=>{let n=t?t.charAt(0).toLowerCase()+t.slice(1):void 0;return x.jsx(m,{showClose:!0,onClose:e,icon:h,iconVariant:`error`,title:`Identity verification failed`,subtitle:n?`We can't complete identity verification because ${n}. Please try again or contact support for assistance.`:`We couldn't verify your identity. Please try again or contact support for assistance.`,primaryCta:{label:`Close`,onClick:e},watermark:!0})},M=({onClose:e,email:t})=>x.jsx(m,{showClose:!0,onClose:e,icon:g,title:`Identity verification in progress`,subtitle:`We're waiting for Persona to approve your identity verification. This usually takes a few minutes, but may take up to 24 hours.`,primaryCta:{label:`Done`,onClick:e},watermark:!0,children:x.jsxs(y,{theme:`light`,children:[`You'll receive an email at `,t,` once approved with instructions for completing your deposit.`]})}),N=({onClose:e,onAcceptTerms:t,isLoading:n})=>x.jsx(m,{showClose:!0,onClose:e,icon:b,title:`Verify your identity to continue`,subtitle:`Finish verification with Persona — it takes just a few minutes and requires a government ID.`,helpText:x.jsxs(x.Fragment,{children:[`This app uses Bridge to securely connect accounts and move funds. By clicking "Accept," you agree to Bridge's`,` `,x.jsx(`a`,{href:`https://www.bridge.xyz/legal`,target:`_blank`,rel:`noopener noreferrer`,children:`Terms of Service`}),` `,`and`,` `,x.jsx(`a`,{href:`https://www.bridge.xyz/legal/row-privacy-policy/bridge-building-limited`,target:`_blank`,rel:`noopener noreferrer`,children:`Privacy Policy`}),`.`]}),primaryCta:{label:`Accept and continue`,onClick:t,loading:n},watermark:!0}),P=({onClose:e})=>x.jsx(m,{showClose:!0,onClose:e,icon:v,iconVariant:`success`,title:`Identity verified successfully`,subtitle:`We've successfully verified your identity. Now initiate a bank transfer to view instructions.`,primaryCta:{label:`Initiate bank transfer`,onClick:()=>{},loading:!0},watermark:!0}),F=({opts:e,onClose:t,onBack:n,onEditSourceAsset:r,onSelectAmount:i,isLoading:a})=>x.jsxs(m,{showClose:!0,onClose:t,showBack:!!n,onBack:n,headerTitle:`Buy ${e.destination.asset.toLocaleUpperCase()}`,primaryCta:{label:`Continue`,onClick:i,loading:a},watermark:!0,children:[x.jsx(u,{currency:e.source.selectedAsset,inputMode:`decimal`,autoFocus:!0}),x.jsx(d,{selectedAsset:e.source.selectedAsset,onEditSourceAsset:r})]}),I=({onClose:e,onBack:t,onAcceptTerms:n,onSelectAmount:r,onSelectSource:i,onEditSourceAsset:a,opts:o,state:s,email:c,isLoading:l})=>s.status===`select-amount`?x.jsx(F,{onClose:e,onBack:t,onSelectAmount:r,onEditSourceAsset:a,opts:o,isLoading:l}):s.status===`select-source-asset`?x.jsx(p,{onSelectSource:i,opts:o,isLoading:l}):s.status===`kyc-prompt`?x.jsx(N,{onClose:e,onAcceptTerms:n,opts:o,isLoading:l}):s.status===`kyc-incomplete`?x.jsx(M,{onClose:e,email:c}):s.status===`kyc-success`?x.jsx(P,{onClose:e}):s.status===`kyc-error`?x.jsx(j,{onClose:e,reason:s.reason}):s.status===`account-details`?x.jsx(T,{onClose:e,data:s.data}):s.status===`create-customer-error`||s.status===`get-customer-error`?x.jsx(A,{onClose:e}):null,L={component:()=>{let{user:e}=a(),t=o().data;if(!t?.FundWithBankDepositScreen)throw Error(`Missing data`);let{onSuccess:n,onFailure:s,onBack:c,opts:l,createOrUpdateCustomer:u,getCustomer:d,getOrCreateVirtualAccount:f}=t.FundWithBankDepositScreen,[p,m]=S.useState(l),[h,g]=S.useState({status:`select-amount`}),[_,v]=S.useState(null),[y,b]=S.useState(!1),C=S.useRef(null),T=S.useCallback((async()=>{let e;b(!0),v(null);try{e=await d({kycRedirectUrl:window.location.origin})}catch(e){if(!e||typeof e!=`object`||!(`status`in e)||e.status!==404)return g({status:`get-customer-error`}),v(e),void b(!1)}if(!e)try{e=await u({hasAcceptedTerms:!1,kycRedirectUrl:window.location.origin})}catch(e){g({status:`create-customer-error`}),v(e),b(!1);return}if(!e)return g({status:`create-customer-error`}),v(Error(`Unable to create customer`)),void b(!1);if(e.status===`not_started`&&e.kyc_url)return g({status:`kyc-prompt`,kycUrl:e.kyc_url}),void b(!1);if(e.status===`not_started`)return g({status:`get-customer-error`}),v(Error(`Unexpected user state`)),void b(!1);if(e.status===`rejected`)return g({status:`kyc-error`,reason:e.rejection_reasons?.[0]?.reason}),v(Error(`User KYC rejected.`)),void b(!1);if(e.status===`incomplete`)return g({status:`kyc-incomplete`}),void b(!1);if(e.status!==`active`)return g({status:`get-customer-error`}),v(Error(`Unexpected user state`)),void b(!1);e.status;try{let e=await f({destination:p.destination,provider:p.provider,source:{asset:p.source.selectedAsset}});g({status:`account-details`,data:e})}catch(e){g({status:`create-customer-error`}),v(e),b(!1)}}),[p]),E=S.useCallback((async()=>{if(v(null),b(!0),h.status!==`kyc-prompt`)return v(Error(`Unexpected state`)),void b(!1);let e=i({location:h.kycUrl});try{await u({hasAcceptedTerms:!0})}catch(t){e&&!e.closed&&e.close(),g({status:`create-customer-error`}),v(t),b(!1);return}if(!e)return v(Error(`Unable to begin kyc flow.`)),b(!1),void g({status:`create-customer-error`});C.current=new AbortController;let t=await(async(e,t)=>{let n=await r({operation:async()=>({done:w(e)===window.location.origin,closed:e.closed}),until:({done:e,closed:t})=>e||t,delay:0,interval:500,attempts:360,signal:t});return n.status===`aborted`?(e.close(),{status:`aborted`}):n.status===`max_attempts`?{status:`timeout`}:n.result.done?(e.close(),{status:`redirected`}):{status:`closed`}})(e,C.current.signal);if(t.status===`aborted`)return;if(t.status===`closed`)return void b(!1);t.status;let n=await r({operation:()=>d({}),until:e=>e.status===`active`||e.status===`rejected`,delay:0,interval:2e3,attempts:60,signal:C.current.signal});if(n.status!==`aborted`){if(n.status===`max_attempts`)return g({status:`kyc-incomplete`}),void b(!1);if(n.status,n.result.status===`rejected`)return g({status:`kyc-error`,reason:n.result.rejection_reasons?.[0]?.reason}),v(Error(`User KYC rejected.`)),void b(!1);if(n.result.status!==`active`)return g({status:`kyc-incomplete`}),void b(!1);e.closed||e.close(),n.result.status;try{g({status:`kyc-success`});let e=await f({destination:p.destination,provider:p.provider,source:{asset:p.source.selectedAsset}});g({status:`account-details`,data:e})}catch(e){g({status:`create-customer-error`}),v(e)}finally{b(!1)}}}),[g,v,b,u,f,h,p,C]),D=S.useCallback((e=>{g({status:`select-amount`}),m({...p,source:{...p.source,selectedAsset:e}})}),[g,m]),O=S.useCallback((()=>{g({status:`select-source-asset`})}),[g]);return x.jsx(I,{onClose:S.useCallback((async()=>{C.current?.abort(),!p.showBackButton||h.status!==`select-amount`&&h.status!==`select-source-asset`?_?s(_):await n():s(Error(`User cancelled funding`))}),[_,C,s,n,p.showBackButton,h.status]),onBack:c,opts:p,state:h,isLoading:y,email:e.email.address,onAcceptTerms:E,onSelectAmount:T,onSelectSource:D,onEditSourceAsset:O})}};export{L as FundWithBankDepositScreen,L as default};