import{o as e}from"./rolldown-runtime-CWbhGuaG.js";import{n as t,t as n}from"./jsx-runtime-BSH7i1dO.js";import{t as r}from"./ShieldCheckIcon--dGlM5--.js";import{c as i,s as a}from"./Loader-UAZqxsnw-DiNA_v_s.js";import{A as o,S as s,a as c,v as l}from"./user-7nkkCigB-DufB_f8k.js";import{l as u}from"./ModalHeader-Cpr12QDv-BcmcXltA.js";import{a as d}from"./Layouts-CaU-iybi-D-m356hk.js";import{a as f,h as p,i as m,p as h,s as g}from"./shared-DHCXBpBN-nTizHH_F.js";import{u as _}from"./index-CIS7VJyX.js";import{p as v}from"./errors-DfUuyeiY-Dub6Syd_.js";import{i as y}from"./Screen-BeICRa3l-CWMXuI03.js";var b=n(),x=e(t(),1),S={component:()=>{let[e,t]=x.useState(!0),{authenticated:n,user:i}=s(),{walletProxy:a,closePrivyModal:u,createAnalyticsEvent:S,client:E}=o(),{navigate:D,data:O,onUserCloseViaDialogOrKeybindRef:k}=l(),[A,j]=x.useState(void 0),[M,N]=x.useState(``),[P,F]=x.useState(!1),{entropyId:I,entropyIdVerifier:L,onCompleteNavigateTo:R,onSuccess:z,onFailure:B}=O.recoverWallet,V=(e=`User exited before their wallet could be recovered`)=>{u({shouldCallAuthOnSuccess:!1}),B(typeof e==`string`?new v(e):e)};return k.current=V,x.useEffect((()=>{if(!n)return V(`User must be authenticated and have a Privy wallet before it can be recovered`)}),[n]),b.jsxs(y,{children:[b.jsx(y.Header,{icon:r,title:`Enter your password`,subtitle:`Please provision your account on this new device. To continue, enter your recovery password.`,showClose:!0,onClose:V}),b.jsx(y.Body,{children:b.jsx(C,{children:b.jsxs(`div`,{children:[b.jsxs(m,{children:[b.jsx(f,{type:e?`password`:`text`,onChange:e=>(e=>{e&&j(e)})(e.target.value),disabled:P,style:{paddingRight:`2.3rem`}}),b.jsx(p,{style:{right:`0.75rem`},children:e?b.jsx(h,{onClick:()=>t(!1)}):b.jsx(g,{onClick:()=>t(!0)})})]}),!!M&&b.jsx(w,{children:M})]})})}),b.jsxs(y.Footer,{children:[b.jsx(y.HelpText,{children:b.jsxs(d,{children:[b.jsx(`h4`,{children:`Why is this necessary?`}),b.jsx(`p`,{children:`You previously set a password for this wallet. This helps ensure only you can access it`})]})}),b.jsx(y.Actions,{children:b.jsx(T,{loading:P||!a,disabled:!A,onClick:async()=>{F(!0);let e=await E.getAccessToken(),t=c(i,I);if(!e||!t||A===null)return V(`User must be authenticated and have a Privy wallet before it can be recovered`);try{S({eventName:`embedded_wallet_recovery_started`,payload:{walletAddress:t.address}}),await a?.recover({accessToken:e,entropyId:I,entropyIdVerifier:L,recoveryPassword:A}),N(``),R?D(R):u({shouldCallAuthOnSuccess:!1}),z?.(t),S({eventName:`embedded_wallet_recovery_completed`,payload:{walletAddress:t.address}})}catch(e){_(e)?N(`Invalid recovery password, please try again.`):N(`An error has occurred, please try again.`)}finally{F(!1)}},$hideAnimations:!I&&P,children:`Recover your account`})}),b.jsx(y.Watermark,{})]})]})}},C=a.div`
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
`,w=a.div`
  line-height: 20px;
  height: 20px;
  font-size: 13px;
  color: var(--privy-color-error);
  text-align: left;
  margin-top: 0.5rem;
`,T=a(u)`
  ${({$hideAnimations:e})=>e&&i`
      && {
        /* Remove animations because the recoverWallet task on the iframe partially
           blocks the renderer, so the animation stutters and doesn't look good */
        transition: none;
      }
    `}
`;export{S as PasswordRecoveryScreen,S as default};