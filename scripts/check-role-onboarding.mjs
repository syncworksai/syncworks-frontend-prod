import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read=path=>readFileSync(path,"utf8");

test("public signup chooser links all four roles and keeps secure invite-only claims",()=>{
  const page=read("src/pages/GetStarted.jsx");
  const app=read("src/App.jsx");
  for(const role of ["personal","business","pm","retail","food"]) {
    assert.match(page,new RegExp('key:"'+role+'"'));
  }
  assert.match(page,/\/tenant\/accept/);
  assert.match(page,/\/investor\/accept/);
  for(const role of ["pm","tenant","owner"]) assert.match(page,new RegExp('key:"'+role+'"'));
  assert.match(page,/Property Owner \/ Partner/);
  assert.match(page,/\/onboarding\/property-management/);
  assert.match(page,/\/onboarding\/business/);
  assert.match(page,/invitation code/i);
  assert.match(app,/path="\/get-started" element=\{<GetStarted/);
  assert.match(app,/path="\/onboarding\/business" element=\{<ProtectedRoute><AddBusiness/);
  assert.match(app,/path="\/onboarding\/property-management"/);
});

test("landing page has direct signup CTAs for every role",()=>{
  const login=read("src/pages/Login.jsx");
  assert.match(login,/ONBOARDING_LINKS/);
  for(const role of ["personal","business","pm","retail","food"]) {
    assert.match(login,new RegExp('"'+role+'"'));
  }
  assert.match(login,/to="\/get-started"/);
  assert.match(login,/to=\{`\/register\?role=\$\{role\}`\}/);
});

test("new users create verified personal identity before role, business contact email is distinct",()=>{
  const signup=read("src/pages/Register.jsx");
  assert.match(signup,/startEmailVerification/);
  assert.match(signup,/registration_proof: registrationProof/);
  assert.match(signup,/first_name: account.firstName\.trim\(\)/);
  assert.match(signup,/chosenRole === "tenant"/);
  assert.match(signup,/chosenRole === "owner"/);
  assert.match(signup,/onRoleContinue/);
  assert.match(signup,/navigate\("\/onboarding\/business\?vertical="/);
  assert.doesNotMatch(signup,/api.post\("\/businesses\/|\/auth\/upgrade-to-sbo-promo\//);
  assert.doesNotMatch(signup,/\/business-access-codes\/redeem\//);
});

test("existing account can create separate business without second login or unverified waived subscription",()=>{
  const s=read("src/pages/AddBusiness.jsx");
  assert.match(s,/user\?\.email/);
  assert.match(s,/business_email:companyEmail/);
  assert.match(s,/companyEmail.*personalEmail/);
  assert.doesNotMatch(s,/\/auth\/upgrade-to-sbo-promo\//);
  assert.doesNotMatch(s,/Business access code/);
  assert.match(s,/setCreatedId\(id\)/);
  assert.match(s,/\/sbo\/settings\/general\?setup=1/);
});

test("registration opens over the SyncWorks landing page and keeps Personal-first flow",()=>{
  const signup=read("src/pages/Register.jsx");
  const login=read("src/pages/Login.jsx");
  assert.match(signup,/function RegistrationBackdrop/);
  assert.match(signup,/<Login backgroundOnly \/>/);
  assert.match(signup,/role="dialog" aria-modal="true"/);
  assert.match(signup,/aria-label="Select signup type"/);
  assert.match(signup,/roleSignupUrl\(role\)/);
  assert.match(signup,/Step 1: Personal account/);
  assert.match(login,/backgroundOnly = false/);
  assert.match(login,/Onboard a business/);
  assert.match(login,/Service business onboarding/);
  assert.match(signup,/Tenant invitation code/);
  assert.match(signup,/Property Owner \/ Partner invitation code/);
  assert.match(signup,/claimPath\(inviteCode\)/);
  assert.match(signup,/role==="pm" \? isPM/);
  const pm = read("src/pages/PMCompanySetup.jsx");
  assert.match(pm,/\/pm-hub\/workspaces\/current\//);
  const owner = read("src/pages/InvestorAcceptInvite.jsx");
  assert.match(owner,/\/pm-hub\/access\/investors\/accept\//);
  assert.match(owner,/URLSearchParams\(search\)/);
});

test("invitation links survive authentication redirects and preserve signup code",()=>{
  const login=read("src/pages/Login.jsx");
  const protectedRoute=read("src/components/ProtectedRoute.jsx");
  assert.match(protectedRoute,/location\.pathname \+ location\.search/);
  assert.match(login,/location\.state\?\.from/);
  assert.match(login,/inviteRole/);
  assert.match(login,/signupParams\.set\("code", invitedCode\)/);
  assert.match(login,/signupPath=\{signupPath\}/);
  assert.match(login,/nav\(returnTo, \{ replace: true \}\)/);
});

test("owner-facing settings and portal use PM-scoped claims and clear labels",()=>{
  const settings=read("src/pages/InvestorSettings.jsx");
  const dashboard=read("src/pages/InvestorDashboard.jsx");
  const portfolio=read("src/pages/PMInvestorPortfolio.jsx");
  assert.match(settings,/Property Owner \/ Partner Settings/);
  assert.match(settings,/\/pm-hub\/access\/investors\/accept\//);
  assert.doesNotMatch(settings,/const paths = \["\/investor\/accept\//);
  assert.match(dashboard,/Property Owner \/ Partner/);
  assert.match(portfolio,/Property Owner \/ Partner Portal/);
});

 test("global menu lists named organizations and exposes add-company entry points",()=>{
 const nav=read("src/components/navigation/GlobalModeBar.jsx");
 assert.match(nav,/myBusinesses/);
 assert.match(nav,/businessWorkspaces\.map/);
 assert.match(nav,/pmWorkspace\.name/);
 assert.match(nav,/\/onboarding\/business/);
 assert.match(nav,/\/onboarding\/property-management/);
 assert.doesNotMatch(nav,/label: "Create Business", to: "\/upgrade"/);
 });

test("SWFF26 platform fee disclaimer appears only at subscription redemption",()=>{
  const add=read("src/pages/AddBusiness.jsx");
  const upgrade=read("src/pages/Upgrade.jsx");
  assert.doesNotMatch(add,/accepts_fee|transaction platform fees may still apply/);
  assert.match(upgrade,/promoCode.*SWFF26/);
  assert.match(upgrade,/promoFeeAcknowledged/);
  assert.match(upgrade,/1% SyncWorks platform transaction fee/);
  assert.match(upgrade,/subscriptions_exempt/);
});

test("mobile add-business form retains safe scroll and tappable submit",()=>{
 const page=read("src/pages/AddBusiness.jsx");
 assert.match(page,/data-sw-business-onboarding/);
 assert.match(page,/pb-\[max\(14rem,env\(safe-area-inset-bottom\)\)\]/);
 assert.match(page,/touch-manipulation/);
 assert.match(page,/disabled=\{saving\}/);
});

test("employee email link preserves clean code through login and registration",()=>{
  const invite=read("src/pages/EmployeeInvite.jsx");
  const login=read("src/pages/Login.jsx");
  const register=read("src/pages/Register.jsx");
  assert.match(invite,/cleanInviteCode/);
  assert.match(invite,/signupLink = `\/register\?role=personal&next=/);
  assert.match(invite,/loginLink = `\/login\?next=/);
  assert.match(invite,/\/auth\/employee-invites\/accept\//);
  assert.match(login,/employeeInvite = returnTo.startsWith/);
  assert.match(login,/useState\(\(\) => employeeInvite\)/);
  assert.match(register,/returnTo.startsWith\("\/employee\/invite\?code="\)/);
});


test("both business creation routes leave Marketplace consent off unless explicitly selected",()=>{
  const add=read("src/pages/AddBusiness.jsx");
  const register=read("src/pages/Register.jsx");
  assert.match(add,/accepts_marketplace_tickets:false,/);
  assert.match(add,/checked=\{form\.accepts_marketplace_tickets\} onChange=\{e=>set\("accepts_marketplace_tickets",e\.target\.checked\)\}/);
  assert.match(add,/accepts_marketplace_tickets:form\.accepts_marketplace_tickets,/);
  assert.match(register,/navigate\("\/onboarding\/business\?vertical="/);
  assert.doesNotMatch(register,/accepts_marketplace_tickets:|api.post\("\/businesses\//);
  assert.match(add,/optional; change later in Business Settings/);
  assert.match(add,/Not now \(no Marketplace requests\)/);
});

test("actual Add Business and guided setup use mobile focused steps without enabling checkout or consent",()=>{
 const add=read("src/pages/AddBusiness.jsx"),wizard=read("src/components/sbo/SboSetupWizard.jsx"),settings=read("src/pages/SboSettings.jsx"),app=read("src/App.jsx");
 assert.match(app,/path="\/onboarding\/business" element=\{<ProtectedRoute><AddBusiness/);
 assert.match(add,/if\(step<BUSINESS_GUIDED_STEPS.length-1\)\{setStep\(step\+1\);return;\}/);
 assert.match(add,/useMobileDrawerViewport\(layoutRef\)/);
 assert.match(add,/useBusinessOnboardingFocus\(bodyRef,phone\)/);
 assert.match(add,/api.post\("\/businesses\//);
 assert.match(add,/navigate|nav\("\/sbo\/settings\/general\?setup=1/);
 assert.match(wizard,/ResponsiveWorkspaceDrawer label="Set up your business"/);
 assert.match(wizard,/sw_business_setup_progress_v2:\$\{user.id\}:\$\{businessId\}/);
 assert.match(wizard,/setAcceptsMarketplace\(\s*!!business\?\.accepts_marketplace_tickets/);
 assert.match(wizard,/disabled=\{saving\|\|idx>step\}/);
 assert.match(wizard,/modulePrice\(key\)/);
 assert.match(wizard,/\["LEADS","Leads Only"/);
 assert.match(wizard,/navigate\("\/customer\/plans",\{state:\{businessPlanReview:planChoice\}\}\)/);
 assert.match(wizard,/No subscription, trial, payment or Marketplace publication occurs here/);
 assert.match(settings,/key=\{resolvedBusinessId\}/);
 assert.match(settings,/api.patch\(`\/businesses\/\$\{resolvedBusinessId\}\/`, payload\)/);
});

test("Marketplace onboarding explains matching, consent and provisional fees without publication",()=>{
 const wizard=read("src/components/sbo/SboSetupWizard.jsx");
 assert.match(wizard,/How Marketplace works/);
 assert.match(wizard,/accept or decline/);
 assert.match(wizard,/BUSINESS_FEE_TEXT/);
 assert.match(read("src/components/upgrade/approvedModuleCatalog.mjs"),/pre-tax service subtotal \(maximum \$50 per transaction\)/);
 assert.match(wizard,/not permission to publish a public profile/);
 assert.match(wizard,/Leave off or change later/);
 assert.match(wizard,/useState\(false\)/);
});

test("Phone onboarding uses viewport-bounded form body, compact actions, no legacy guide flash and real contact value",async()=>{
 const {onboardingPhoneValue,onboardingFocusScroll}=await import("../src/components/sbo/businessOnboardingLayout.mjs");
 const {drawerViewport}=await import("../src/components/shell/mobileDrawerViewport.mjs");
 assert.deepEqual(drawerViewport(844,{offsetTop:0,height:480}),{top:0,bottom:364});
 assert.deepEqual(drawerViewport(667,{offsetTop:100,height:285}),{top:100,bottom:282});
 assert.equal(onboardingFocusScroll({top:140,bottom:336},{top:320,bottom:364}),40);
 assert.equal(onboardingFocusScroll({top:140,bottom:336},{top:150,bottom:194}),-2);
 assert.equal(onboardingFocusScroll({top:140,bottom:336},{top:180,bottom:224}),0);
 for(const bad of [true,false,null,42,"true","False","undefined","null"])assert.equal(onboardingPhoneValue(bad),"");
 assert.equal(onboardingPhoneValue(" 334-555-1212 "),"334-555-1212");
 const add=read("src/pages/AddBusiness.jsx"),css=read("src/pages/BusinessOnboardingPhone.css"),wizard=read("src/components/sbo/SboSetupWizard.jsx"),settings=read("src/pages/SboSettings.jsx"),guideCss=read("src/components/sbo/SboSetupWizardPhone.css");
 assert.match(add,/sw-add-business-scroll/);
 assert.match(add,/Create & continue/);
 assert.match(add,/setStep\(0\)/);
 assert.match(css,/\.sw-add-business-actions\{position:static;flex:none/);
 assert.match(css,/\.sw-add-business-scroll\{flex:1;min-height:0;overflow-y:auto/);
 assert.match(css,/--sw-drawer-view-bottom/);
 assert.match(css,/nav\.sw-role-mobile-nav/);
 assert.match(settings,/if\(phoneMode&&wizardOpen\)/);
 assert.ok(settings.indexOf("if(phoneMode&&wizardOpen)")<settings.indexOf('data-sbo-standalone-detail="true"'));
 assert.match(wizard,/>\{phoneLayout=><div/);
 assert.match(wizard,/label="Phone \(optional\)"\s+type="tel"\s+value=\{phone\}/);
 assert.match(wizard,/setPhone\(onboardingPhoneValue\(business\?\.phone\)\)/);
 assert.doesNotMatch(wizard,/>\{phone=><div/);
 assert.match(wizard,/OptionalSetupDetails phone=\{phoneLayout\}/);
 assert.match(guideCss,/\.sw-sbo-setup-foot.*padding:6px 10px/);
});

test("Phone onboarding service browser never guesses matches and retains chosen plan for display review",async()=>{
 const {serviceSelectionPage}=await import("../src/components/sbo/businessOnboardingLayout.mjs");
 const rows=[{id:1,name:"Automotive",parentName:"Vehicle"},{id:2,name:"Plumbing",parentName:"Home"},{id:3,name:"Heating",parentName:"Home"}];
 assert.deepEqual(serviceSelectionPage(rows,"","",0).rows,[]);
 assert.equal(serviceSelectionPage(rows,"","",0).active,false);
 assert.deepEqual(serviceSelectionPage(rows,"","Home",0,1).rows.map(row=>row.id),[2]);
 assert.deepEqual(serviceSelectionPage(rows,"","Home",1,1).rows.map(row=>row.id),[3]);
 assert.deepEqual(serviceSelectionPage(rows,"plumb","Vehicle",0).rows.map(row=>row.id),[2]);
 assert.equal(serviceSelectionPage(rows,"nonsense","",0).total,0);
 const wizard=read("src/components/sbo/SboSetupWizard.jsx"),settings=read("src/pages/SboSettings.jsx");
 assert.match(wizard,/phoneLayout\?<Card title="What you offer"/);
 assert.match(wizard,/aria-pressed=\{selectedServiceSet.has\(row.id\)\}/);
 assert.match(wizard,/serviceSelectionPage\(serviceRows,serviceQuery,serviceGroup,servicePage\)/);
 assert.match(wizard,/setSameAddress\(false\)/);
 assert.match(wizard,/placeholder="123 Main St"/);
 assert.doesNotMatch(wizard,/9073 Chastain|placeholder="Jacob Lord"/);
 assert.doesNotMatch(settings,/placeholder="Jacob Lord"/);
 assert.match(wizard,/navigate\("\/customer\/plans",\{state:\{businessPlanReview:planChoice\}\}\)/);
});

test("Sydney business guide asks one small question, allows edits, and validates final review before create",async()=>{
 const {BUSINESS_GUIDED_STEPS,businessGuidedError}=await import("../src/components/sbo/businessOnboardingLayout.mjs");const add=read("src/pages/AddBusiness.jsx"),wizard=read("src/components/sbo/SboSetupWizard.jsx");
 assert.equal(BUSINESS_GUIDED_STEPS.length,6);assert.ok(BUSINESS_GUIDED_STEPS.every(row=>row.question&&row.why));
 const form={name:"Synthetic Business",business_email:"",phone:"",base_zip:"36117",accepts_marketplace_tickets:false};
 assert.equal(businessGuidedError(form,5),"");assert.match(businessGuidedError({...form,name:""},0),/business name/);assert.match(businessGuidedError({...form,business_email:"not-email"},1),/contact email/);assert.match(businessGuidedError({...form,base_zip:"xx"},3),/ZIP/);
 assert.match(add,/Sydney · Setup guide/);assert.match(add,/step===5/);assert.match(add,/setStep\(index\)/);assert.match(add,/businessGuidedError\(form,step\)/);assert.equal((add.match(/api.post\("\/businesses\//g)||[]).length,1);assert.match(add,/Not now \(no Marketplace requests\)/);assert.match(wizard,/Edit saved company contact/);
});

test("New customer guided signup preserves actual proof and single create, explicit optional profile location, and desktop guided business toggle",()=>{
 const reg=read("src/pages/Register.jsx"),gate=read("src/components/identity/IdentityOnboardingGate.jsx"),add=read("src/pages/AddBusiness.jsx");
 assert.match(reg,/setRegistrationProof\(result.registration_proof\)/);assert.match(reg,/if\(accountStep<3\)/);assert.match(reg,/registration_proof: registrationProof/);assert.equal((reg.match(/await register\(/g)||[]).length,1);assert.match(reg,/Password not displayed/);assert.match(reg,/Does everything look right/);assert.doesNotMatch(reg,/api.post\("\/businesses\/|upgrade-to-sbo-promo/);
 assert.match(gate,/Skip Home/);assert.match(gate,/Skip location/);assert.match(gate,/onClick=\{useCurrentLocation\}/);assert.match(gate,/if\(profile\?\.home_location\)return true/);assert.match(gate,/onboarding_completed: true/);assert.match(add,/const guided=phone\|\|preferGuide/);assert.match(add,/Use form instead/);
});

import {freshLab,labNext,labSteps,verifiedLabAccess} from "../src/pages/onboardingLabModel.mjs";
test("Private Onboarding Lab is a server-verified founder-only synthetic preview",()=>{
 assert.equal(verifiedLabAccess({enabled:true,account_id:5},"5",true,true),true);
 for(const [p,owner,token,auth] of [[{enabled:true,account_id:6},"5",true,true],[{enabled:false,account_id:5},"5",true,true],[{enabled:true,account_id:5},"5",false,true],[{enabled:true,account_id:5},"5",true,false],[null,"5",true,true]])assert.equal(verifiedLabAccess(p,owner,token,auth),false);
 let s={...freshLab(),role:"personal"};s=labNext(s);assert.equal(labSteps(s.role)[s.step].id,"verify");assert.equal(labNext(s),s);s={...s,verified:true};while(!s.finished)s=labNext(s);assert.equal(s.finished,true);
 s={...freshLab(),role:"business",verified:true};for(let i=0;i<labSteps(s.role).length;i++)s=labNext(s);assert.equal(s.finished,true);assert.equal(labSteps("business").length,labSteps("personal").length+6);assert.equal(freshLab().verified,false);
 const page=readFileSync("src/pages/OnboardingLab.jsx","utf8"),route=readFileSync("src/pages/PrivateShowcase.jsx","utf8");
 assert.match(route,/privatePreviewTab\(searchParams.get\("tab"\)\)/);assert.match(route,/preview\?<OnboardingLab preview=\{preview\}\/>:<SterlingShowcase\/>/);
 assert.match(page,/api.get\("\/sync-ai\/freelance\/pilot\/access\/"[\s\S]*?expectedAuthToken:token/);
 assert.match(page,/verifiedLabAccess\(data,owner,getToken\(\)===token,isAuthed\)/);
 assert.match(page,/if\(!allowed\)return/);
 assert.doesNotMatch(page,/api\.(?:post|patch|put|delete)\(|localStorage|sessionStorage|navigator\.geolocation|fetch\(/);
 assert.match(page,/No account, business, verification email, connection or subscription was created/);
});

import {BLANK_DASHBOARDS,privatePreviewTab} from "../src/pages/onboardingLabModel.mjs";
test("Blank role dashboard previews use exact private tabs and fictional empty state only",()=>{
 assert.equal(privatePreviewTab("onboarding-lab"),"lab");
 for(const role of ["personal","business","tenant"])assert.equal(privatePreviewTab("blank-"+role),role);
 for(const invalid of ["blank-admin","blank-personal/","blank-business&owner=1","",null])assert.equal(privatePreviewTab(invalid),null);
 assert.deepEqual(BLANK_DASHBOARDS.personal.tiles.map(x=>x[0]),["Tasks","Requests","Social","Business","SyncFit","Finance"]);
 assert.ok(BLANK_DASHBOARDS.business.metrics.every(x=>x[1]==="—"));
 assert.equal(BLANK_DASHBOARDS["tenant-invitation"].tiles.length,0);assert.match(BLANK_DASHBOARDS["tenant-invitation"].details["Accept Invitation"],/No invitation is created or accepted/);
 const page=readFileSync("src/pages/OnboardingLab.jsx","utf8");
 assert.match(page,/if\(!allowed\)return[\s\S]*?<BlankDashboard/);
 assert.match(page,/layout approximation · no live data/);
 assert.doesNotMatch(page,/CustomerDashboardResponsive|SboCompactOffice|TenantDashboard|useSydneyLauncherAccess|api\.(?:post|patch|put|delete)\(/);
});

test("Private founder test links and signup alerts are server-gated, registration receipt is honest",()=>{
 const menu=read("src/components/navigation/GlobalModeBar.jsx"),privatePage=read("src/pages/PrivateShowcase.jsx"),prefs=read("src/components/help/SignupAlertPreferences.jsx"),reg=read("src/pages/Register.jsx"),prospect=read("src/pages/platform/GodModeProspects.jsx");
 assert.match(menu,/data\?\.enabled===true&&String\(data.account_id\)===menuOwner/);assert.match(menu,/return privateLabAllowed\?<Link/);for(const tab of ["onboarding-lab","blank-personal","blank-business","blank-tenant","signup-alerts"])assert.ok(menu.includes(tab));assert.match(privatePage,/SignupAlertPreferences/);
 assert.match(prefs,/api.get\("\/auth\/signup-alert-preference\/"/);assert.match(prefs,/api.post\("\/auth\/signup-alert-preference\/",\{enabled\}/);assert.match(prefs,/Turn signup alerts on/);assert.match(prefs,/delivery not verified/);assert.match(reg,/registered\?\.welcome_email/);assert.match(reg,/welcome email delivery could not be confirmed/i);assert.match(prospect,/const signupUrl="https:\/\/syncworksapp.com\/register\?role=business"/);assert.doesNotMatch(prospect,/clipboard.writeText\(selected.signup_url\)/);
});

test("Prepared business invite stays recipient-verified, explicit and separate from creating a company",()=>{
 const reg=read("src/pages/Register.jsx"),auth=read("src/auth/AuthContext.jsx"),add=read("src/pages/AddBusiness.jsx"),prospect=read("src/pages/platform/GodModeProspects.jsx");
 for(const content of [reg,auth,prospect])assert.ok(content.includes("[A-Za-z0-9_-]{43}"));
 assert.ok(reg.includes('location.hash.match'));assert.ok(reg.includes('navigate(location.pathname+location.search,{replace:true})'));
 assert.ok(reg.includes('stage!=="ACCOUNT"'));assert.ok(reg.includes('registration_proof:registrationProof,consent:true'));assert.ok(reg.includes('preparedReview?.proof===registrationProof'));
 assert.ok(reg.includes('Continue without prepared link'));assert.ok(reg.includes('preparedInvite:registered?.prepared_invite_claimed===true'));
 assert.ok(auth.includes('payload.prepared_invite_consent===true'));assert.ok(add.includes('expectedAuthToken:token'));assert.ok(add.includes('name:prev.name||data.business_name'));
 assert.ok(prospect.includes('confirm_prepare:true,expected_email:selected.email'));assert.ok(prospect.includes('confirm_revoke:true'));assert.ok(prospect.includes('No email will be sent'));
 assert.equal((reg.match(/await register\(/g)||[]).length,1);
 assert.equal((add.match(/api.post\("\/businesses\//g)||[]).length,1);
});

test("Private menu prefetches verified founder access and always shows five locked slots while pending",()=>{
 const menu=read("src/components/navigation/GlobalModeBar.jsx"),css=read("src/components/navigation/GlobalModeBarMotion.css");
 assert.match(menu,/if\(!open\|\|!isGodMode\|\|!isAuthed\|\|!menuOwner\|\|!menuToken\)return/);
 assert.match(menu,/privateProof\?\.owner===menuOwner&&privateProof\?\.token===menuToken&&isAuthed/);assert.match(menu,/data\?\.enabled===true&&String\(data.account_id\)===menuOwner/);
 assert.match(menu,/return privateLabAllowed\?<Link[^]*?<button key=\{tab\} type="button" disabled/);
 assert.match(menu,/Verifying founder access/);assert.match(menu,/Founder access could not be checked/);assert.match(menu,/Founder access not verified/);assert.match(menu,/setPrivateRetry\(value=>value\+1\)/);assert.match(menu,/active=false;controller.abort\(\)/);
 for(const label of ["Onboarding Lab","Blank Personal","Blank Business","Blank Tenant","Signup Alerts"])assert.ok(menu.includes(label));
 assert.match(css,/data-phone-menu=true\] \.sw-global-private-grid\{display:grid;grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
});

test("Blank role demos isolate live founder chrome in a native fullscreen dialog and keep one simulated dock",()=>{
 const page=readFileSync("src/pages/OnboardingLab.jsx","utf8"),css=readFileSync("src/pages/OnboardingLab.css","utf8");
 assert.match(page,/ref=\{frame\} className="sw-onboard-lab sw-blank-preview sw-blank-frame"/);
 assert.match(page,/node=frame.current[\s\S]*?node.showModal\(\)/);
 assert.match(page,/Demo Mode<\/span>/);assert.match(page,/sw-blank-demo-description/);
 assert.equal((page.match(/aria-label="Simulated role navigation"/g)||[]).length,1);
 assert.match(page,/panel==="Demo screens"\?<\>[\s\S]*?<PreviewLinks\/>/);
 assert.match(css,/grid-template-rows:44px minmax\(0,1fr\) 62px/);
 assert.match(css,/padding-top:max\(52px,env\(safe-area-inset-top\)\)/);
 assert.match(css,/--blank-edge:rgba\(255,255,255,.13\)/);
 assert.match(css,/sw-blank-frame:not\(\[open\]\)\{display:none\}/);
});

test("Tenant Demo Mode defaults to fictional connected account and separates invitation demonstration",()=>{
 assert.equal(privatePreviewTab("blank-tenant"),"tenant");assert.equal(privatePreviewTab("blank-tenant-invitation"),"tenant-invitation");assert.equal(privatePreviewTab("blank-tenant-foreign"),null);
 assert.equal(BLANK_DASHBOARDS.tenant.rent.amount,"$1,200.00");assert.equal(BLANK_DASHBOARDS.tenant.rent.pastDue,"$0.00");
 for(const label of ["Statements","Lease","Documents","Messages","Requests","Settings"])assert.ok(BLANK_DASHBOARDS.tenant.tiles.some(row=>row[0]===label));
 assert.match(BLANK_DASHBOARDS.tenant.details["Pay Rent"],/never requests a payment method or opens a provider/);
 assert.match(BLANK_DASHBOARDS.tenant.details["Create Request"],/No request is submitted here/);
 const page=readFileSync("src/pages/OnboardingLab.jsx","utf8");
 assert.match(page,/role==="tenant"&&<section className="sw-blank-summary sw-blank-rent"/);
 assert.match(page,/role==="tenant-invitation"\?<section/);
 assert.match(page,/btn\("Pay Rent",Wallet\)/);assert.match(page,/btn\("Create Request",Wrench\)/);
 assert.match(page,/Demo payment reviewed. No charge, receipt or balance change occurred/);
 assert.match(page,/Demo routing reviewed. No maintenance request was created or sent/);
 assert.doesNotMatch(page,/api\.(?:post|patch|put|delete)\(|localStorage|sessionStorage|window\.open\(/);
});

import {tenantDemoWeek} from "../src/pages/onboardingLabModel.mjs";
test("Fictional tenant This Week shows scheduled maintenance and conditional rent due without inventing fees",()=>{
 const due=tenantDemoWeek(new Date(2026,11,28,12));assert.equal(due.rentDueThisWeek,true);assert.match(due.rentSummary,/Rent due Fri, Jan 1/);assert.equal(due.requestStatus,"Scheduled");
 const notDue=tenantDemoWeek(new Date(2026,11,14,12));assert.equal(notDue.rentDueThisWeek,false);assert.equal(notDue.rentSummary,"No rent due this week");
 assert.equal(tenantDemoWeek(new Date(NaN)),null);
 const page=readFileSync("src/pages/OnboardingLab.jsx","utf8"),css=readFileSync("src/pages/OnboardingLab.css","utf8");
 assert.match(page,/role==="tenant"\?tenantDemoWeek\(\):null/);assert.match(page,/aria-label="This Week: maintenance and rent"/);
 assert.match(page,/No grace period or late fee is assumed/);assert.match(page,/Fictional schedule only. Nothing is booked, changed or sent/);
 assert.match(css,/sw-blank-week\{margin-top:0/);assert.ok(page.indexOf('className="sw-blank-tenant-actions"')<page.indexOf('className="sw-blank-summary sw-blank-week"'));assert.ok(page.indexOf('className="sw-blank-summary sw-blank-week"')<page.indexOf('className="sw-blank-grid"'));
});

test("Tenant demo weekly card highlights only actual rent due and scheduled maintenance",()=>{
 const page=readFileSync("src/pages/OnboardingLab.jsx","utf8"),css=readFileSync("src/pages/OnboardingLab.css","utf8");
 assert.match(page,/data-week-tone="maintenance"/);assert.match(page,/data-week-tone=\{week.rentDueThisWeek\?"rent":undefined\}/);assert.match(css,/sw-blank-week>div\[data-week-tone=rent\]/);assert.match(css,/sw-blank-week>div\[data-week-tone=maintenance\]/);
});

test("Current location setup explains benefits, optional one-time check, saved Home and sample-only consent",()=>{
 const steps=labSteps("personal"),index=steps.findIndex(row=>row.id==="location"),step=steps[index];
 assert.equal(index,8);
 assert.equal(steps.length,10);
 assert.equal(labSteps("business").length,16);
 assert.equal(step.question,"Would you like to use your current location?");
 assert.match(step.why,/nearby food and services, full Weather and traffic/);
 assert.match(step.why,/saved Home still supplies your dashboard forecast and default service address/);
 assert.match(step.why,/checks your location once/);
 assert.match(step.why,/skip and use saved Home where supported/);
 assert.match(step.why,/never requests or saves your device location/);
 const sample={...freshLab(),role:"personal",verified:true,step:index};
 assert.equal(labNext(sample).location,false);
 assert.equal(labNext({...sample,location:true}).location,true);
 const lab=read("src/pages/OnboardingLab.jsx"),gate=read("src/components/identity/IdentityOnboardingGate.jsx"),profile=read("src/pages/IdentitySettings.jsx"),api=read("src/api/identity.js");
 assert.match(lab,/choice\("Simulate using current location",state.location,\(\)=>set\("location",true\)\)/);
 assert.match(lab,/choice\("Skip current location",!state.location,\(\)=>set\("location",false\)\)/);
 assert.match(lab,/Location checked \(simulated\)/);
 assert.doesNotMatch(lab,/getBrowserPosition|resolveCurrentLocation|navigator\.geolocation/);
 assert.match(gate,/Tapping below checks your location once/);
 assert.match(gate,/SyncWorks receives your device position and may use Google Maps/);
 assert.match(gate,/does not replace Home or publish your position/);
 assert.match(gate,/onClick=\{useCurrentLocation\}/);
 assert.match(gate,/Use current location now/);
 assert.match(gate,/Skip location/);
 assert.match(gate,/Your location book/);
 assert.equal((gate.match(/await getBrowserPosition\(\)/g)||[]).length,1);
 assert.match(gate,/async function useCurrentLocation\(\)[\s\S]*?await getBrowserPosition\(\)/);
 assert.match(profile,/dashboard forecast uses saved Home/);
 assert.match(profile,/onClick=\{useCurrent\}/);
 assert.match(api,/navigator\.geolocation\.getCurrentPosition\(/);
 assert.doesNotMatch(api,/watchPosition/);
});

test("desktop public authentication presentation is scoped and leaves signup gates and simulation intact",()=>{
 const css=read("src/pages/AuthDesktopGlass.css"),login=read("src/pages/Login.jsx"),register=read("src/pages/Register.jsx"),join=read("src/pages/GetStarted.jsx"),privateCss=read("src/pages/PrivateSterlingWorkspace.css"),privatePage=read("src/pages/PrivateShowcase.jsx"),lab=read("src/pages/OnboardingLab.css");
 assert.match(css,/@media\(min-width:768px\)/);assert.match(css,/sw-auth-desktop-login/);assert.match(css,/data-guided-registration=true/);assert.match(css,/syncworks-metallic-s-desktop\.webp/);
 assert.doesNotMatch(css,/bg-emerald-|bg-red-|bg-rose-|bg-amber-|filter:invert/);
 assert.match(login,/sw-auth-desktop-form/);assert.match(register,/data-guided-registration="true"/);assert.match(join,/sw-auth-desktop-join/);
 assert.match(privateCss,/\.sterling-workspace\[data-theme="legacy"\]\{[^}]+background:#000!important/);
 assert.match(privateCss,/\.sterling-workspace\[data-theme="light"\]/);assert.match(privateCss,/\.sterling-workspace\[data-theme="classic"\]/);
 assert.match(privatePage,/Private Sterling business simulator/);assert.match(lab,/\.sw-onboard-lab\{[^}]+background:#000/);
});

test("signup help uses contextual native top-layer instructions, no signup actions",()=>{
 const signup=readFileSync("src/pages/Register.jsx","utf8"),css=readFileSync("src/pages/GuidedRegistration.css","utf8");
 const guide=signup.slice(signup.indexOf("function InfoDrawer"),signup.indexOf("function UpdatesDrawer"));
 assert.match(guide,/dialog.showModal\(\)/);assert.match(guide,/chosenRole==="tenant"/);assert.match(guide,/sign in instead of creating another/);
 assert.match(guide,/invited email/);assert.match(guide,/linked by management/);assert.doesNotMatch(guide,/api\.|register\(|sendVerification/);
 assert.match(css,/sw-signup-howto-body\{min-height:0;overflow:auto/);
});
test("fictional resident details use structured read-only drawer panels",()=>{
 const page=readFileSync("src/pages/OnboardingLab.jsx","utf8"),css=readFileSync("src/pages/OnboardingLab.css","utf8");
 const detail=page.slice(page.indexOf("function TenantSampleDetail"),page.indexOf("function BlankDashboard"));
 for(const label of ["Statements","Lease","Documents","Messages","Requests","Settings","Pay Rent","Create Request"])assert.ok(detail.includes(label));
 assert.match(detail,/disabled>Pay online/);assert.match(detail,/No message was sent/);assert.doesNotMatch(detail,/api\.|localStorage|fetch\(/);
 assert.match(css,/sw-blank-detail-body\{min-height:0;overflow:auto/);
});


test("Private lab phone shell is scoped to measured chrome, not role dialogs or desktop",()=>{
 const lab=read("src/pages/OnboardingLab.jsx"),css=read("src/pages/OnboardingLab.css");
 assert.match(lab,/useAnchoredPhoneDrawer\(ref,phone\)/);
 assert.match(lab,/data-lab-shell="true" data-lab-phone=\{phone\?"true":undefined\}/);
 assert.match(lab,/if\(!allowed\)return <LabShell>/);
 assert.match(lab,/return <LabShell preview=\{!embedded\} conciergeDemo=\{embedded\}>/);
 assert.match(css,/main\[data-lab-shell="true"\]\[data-lab-phone="true"\]\{\s*position:fixed;inset:var\(--sw-phone-drawer-top,115px\) 0 var\(--sw-phone-drawer-bottom,84px\)/);
 assert.match(css,/overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain/);
});


test("Private Concierge presentation shares immutable founder proof and no live actions",async()=>{
  const {privatePreviewTab}=await import("../src/pages/onboardingLabModel.mjs");
  assert.equal(privatePreviewTab("concierge-demo"),"concierge-demo");
  const lab=read("src/pages/OnboardingLab.jsx"),menu=read("src/components/navigation/GlobalModeBar.jsx"),demo=read("src/pages/PrivateConciergeDemo.jsx"),model=read("src/pages/privateConciergeExamples.mjs");
  assert.ok(lab.indexOf("if(!allowed)")<lab.indexOf('if(preview==="concierge-demo")'));
  assert.match(menu,/\["concierge-demo","Concierge Demo"/);
  for(const s of ["I need a ride.","Where to?","Where are you coming from?","What phone number can the provider reach you at?","Any other details?","HVAC","Plumbing","Simulate Marketplace route","Simulate no availability","FOUNDER PRIVATE · SIMULATION ONLY","No actual provider match, notification or email occurred"])assert.ok((demo+model).includes(s),s);
  assert.match(demo,/value=\{sampleAnswer\(step,choices\)\} readOnly/);
  assert.doesNotMatch(demo+model,/fetch\(|axios|api\.post|localStorage\.|navigator\.geolocation|window\.open/);
  assert.match(demo,/No request, ride booking, dispatch, charge or messages sent/);
  assert.match(demo,/\{done&&bubble\(sample.savedProvider/);
  assert.match(demo,/!providerChoice\?<div className="sw-demo-outcomes"/);
});

test("Every current frontend catalog leaf has a valid private demo scenario and no fabricated availability",async()=>{
  const {FLAT_MARKETPLACE_SERVICES}=await import("../src/components/requests/new-request/requestMarketplaceCatalog.js");
  const {PRIVATE_CATALOG_ROWS,PRIVATE_DEMO_SHORTCUTS,privateDemoScenario,privateDemoSearch,sampleAnswer,fictionalSavedOutcome,PRIVATE_DEMO_OUTCOMES}=await import("../src/pages/privateConciergeExamples.mjs");
  assert.equal(PRIVATE_CATALOG_ROWS.length,FLAT_MARKETPLACE_SERVICES.length);
  assert.ok(PRIVATE_CATALOG_ROWS.length>=184);
  assert.equal(new Set(PRIVATE_CATALOG_ROWS.map(row=>row.key)).size,PRIVATE_CATALOG_ROWS.length);
  for(const leaf of FLAT_MARKETPLACE_SERVICES){
    const scenario=privateDemoScenario(leaf.key);
    assert.ok(scenario,leaf.key);
    assert.equal(scenario.label,leaf.label);
    assert.ok(scenario.questions.length>=5,leaf.key);
    assert.equal(new Set(scenario.questions.map(step=>step.id)).size,scenario.questions.length,leaf.key);
    assert.ok(scenario.questions.some(step=>step.id==="phone"),leaf.key);
    assert.ok(scenario.questions.some(step=>step.id==="time"),leaf.key);
    for(const step of scenario.questions){
      assert.ok(step.question&&step.answer&&Array.isArray(step.options),leaf.key);
      assert.equal(sampleAnswer(step,{[step.id]:"untrusted value"}),step.answer);
    }
    if(scenario.savedProvider)assert.match(scenario.savedProvider,/\(TEST\)$/);
  }
  assert.equal(privateDemoScenario("undefined_service"),null);
  assert.equal(PRIVATE_DEMO_SHORTCUTS.length,3);
  assert.ok(privateDemoSearch("dog grooming").some(row=>row.key==="dog_grooming"));
  assert.ok(privateDemoSearch("notary").some(row=>row.key==="notary"));
  assert.ok(privateDemoSearch("photography").some(row=>row.key==="photography"));
  assert.equal(privateDemoScenario("ride").savedProvider,"Big City Taxi (TEST)");
  assert.ok(!PRIVATE_CATALOG_ROWS.some(row=>row.key==="ride"));
  assert.match(fictionalSavedOutcome("Big City Taxi (TEST)"),/No actual provider was contacted/);
  assert.match(PRIVATE_DEMO_OUTCOMES.marketplace,/No actual provider match/);
  assert.match(PRIVATE_DEMO_OUTCOMES.noMatch,/No real availability check/);
});

test("Priority Concierge questions branch for pet service and avoid unsafe or sensitive details",async()=>{
  const {privateDemoScenario}=await import("../src/pages/privateConciergeExamples.mjs");
  const dog=privateDemoScenario("dog_grooming"),salon=privateDemoScenario("dog_grooming",{mode:"Drop off at a grooming salon"});
  assert.match(dog.questions.find(step=>step.id==="breed").question,/breed/i);
  assert.match(dog.questions.find(step=>step.id==="size").question,/size and coat/i);
  assert.equal(dog.questions.find(step=>step.id==="groom").options.length,3);
  assert.equal(dog.questions.find(step=>step.id==="mode").options.length,2);
  assert.match(dog.questions.find(step=>step.id==="location").question,/mobile groomer/i);
  assert.match(salon.questions.find(step=>step.id==="location").question,/salon/i);
  assert.match(dog.savedProvider,/Mobile Groomer \(TEST\)/);
  assert.match(salon.savedProvider,/Grooming Salon \(TEST\)/);
  const notary=privateDemoScenario("notary");
  assert.equal(notary.savedProvider,null);
  assert.match(notary.warning,/not legal advice/i);
  assert.match(notary.warning,/SSNs/);
  assert.ok(notary.questions.find(step=>step.id==="type"));
  const photo=privateDemoScenario("photography");
  for(const id of ["occasion","style","headcount","venue","time","phone"])assert.ok(photo.questions.find(step=>step.id===id));
  const electric=privateDemoScenario("electrical_outlet");
  assert.match(electric.questions.find(step=>step.id==="hazard").question,/smoke, sparks or burning smell/);
  assert.match(electric.warning,/not emergency dispatch/);
});

test("Marketplace onboarding recognizes only expressly selected verified service leaves", async()=>{
 const {exactServiceLeaves,exactSelectedServiceIds,marketplaceCoverageReady}=await import("../src/components/business/exactServiceSelection.mjs");
 const cats=[
  {id:1,key:"home",is_leaf:false,is_active:true},
  {id:2,key:"electrical",parent:1,is_leaf:false,is_active:true},
  {id:3,key:"outlet",parent:2,is_leaf:true,is_active:true},
  {id:4,key:"panel",parent:2,is_leaf:true,is_active:true},
  {id:5,key:"disabled",parent:2,is_leaf:true,is_active:false},
  {id:6,key:"syncworks-demo-hvac",is_leaf:true,is_active:true},
  {id:7,key:"unknown-leaf",parent:2,is_active:true},
  {id:8,key:"unexpected-nonleaf",is_leaf:true,is_active:true},
  {id:9,key:"child",parent:8,is_leaf:true,is_active:true},
 ];
 assert.deepEqual(exactServiceLeaves(cats).map(r=>r.id),[3,4,9]);
 assert.deepEqual(exactSelectedServiceIds(cats,[1,2,5,6,7,8]),[]);
 assert.deepEqual(exactSelectedServiceIds(cats,[2,3,3]),[3]);
 assert.deepEqual(exactSelectedServiceIds([], [3]),[]);
 const base={city:"Montgomery",state:"AL",zip:"36117",radius:25,presence:"on_site",exactIds:[3]};
 assert.equal(marketplaceCoverageReady(base),true);
 for (const change of [{exactIds:[]},{zip:"3611"},{radius:0},{radius:201},{presence:"online"},{city:""},{state:""}]) assert.equal(marketplaceCoverageReady({...base,...change}),false);
});

test("business offering editors browse groups without automatically authorizing descendants",()=>{
 const wizard=read("src/components/sbo/SboSetupWizard.jsx"),editor=read("src/components/business/BusinessServiceOfferingsEditor.jsx"),settings=read("src/pages/SboSettings.jsx");
 assert.match(wizard,/const selectable = exactServiceLeaves\(categories\)/);
 assert.match(wizard,/accepts_marketplace_tickets: !!acceptsMarketplace && localMarketplaceReady/);
 assert.match(wizard,/exactIds\.length\} exact Marketplace service/);
 assert.match(editor,/Opening the leaf picker must not add or remove any saved offering/);
 assert.doesNotMatch(editor,/group\.services\.forEach\(\(service\) => next\.add/);
 assert.doesNotMatch(editor,/"Select All"/);
 assert.match(settings,/exactOfferings\.length/);
 assert.match(settings,/individually selected exact services/);
});

test("Login alone uses approved metallic S and black champagne at all widths, without changing auth behavior",()=>{
 const login=read("src/pages/Login.jsx"),theme=read("src/pages/LoginBrand.css");
 assert.match(login,/import "\.\/LoginBrand\.css"/);
 assert.match(login,/src="\/brands\/syncworks-metallic-s-desktop\.webp"/);
 assert.doesNotMatch(login,/(?:cyan-|text-blue-|fuchsia-|violet-|sky-|syncworks-icon-192|syncworks-water-hero)/);
 assert.match(theme,/\.sw-auth-desktop-login\{background:#000/);
 assert.match(login,/data-login-standalone=\{backgroundOnly \? undefined : "true"\}/);
 assert.match(theme,/body:has\(\[data-login-standalone="true"\]\)/);
 assert.match(theme,/\.sw-auth-desktop-login \.sw-login-primary\{background:linear-gradient/);
 assert.match(theme,/focus-visible\{outline:2px solid #dfc18d/);
 assert.match(theme,/@media\(max-width:1023px\)[\s\S]*?\.sw-login-access\{order:-1\}/);
 assert.match(login,/await login\(\{ email: isEmail \? value : "", username: isEmail \? "" : value, password \}\)/);
 assert.match(login,/nav\(returnTo, \{ replace: true \}\)/);
 assert.match(login,/autoComplete="username"\s+required/);assert.match(login,/autoComplete="current-password"\s+required/);
 assert.match(login,/to="\/forgot-password"/);assert.match(login,/onSubmit=\{onSubmit\}/);
});

import {ADVANCE_RIDE_DEMO,DEMO_ATTENTION_OWNER,DEMO_ATTENTION_ROWS,demoActionableAttention,demoHomePins,demoHomeBusiness,makeDemoHvac,DEMO_SHARE_CODE,DEMO_SHARE_DESTINATION,demoShareProvider,demoRideMatches,demoRideProvider,demoLocalClock,validateDemoRide,makeDemoRide,decideDemoRide} from "../src/pages/privateAdvanceRideModel.mjs";
test("private advance rides enforce previous local calendar day cutoff and explicit local owner decision",()=>{
 const D=ADVANCE_RIDE_DEMO,details={pickup:D.places[0],dropoff:D.places[1],date:D.date,time:D.time,timezone:D.timezone,cutoff:D.cutoff,zip:"00001",providerId:"saved-taxi"};
 assert.deepEqual(demoLocalClock("America/Chicago"),{date:"2026-12-30",time:"09:00"});
 assert.equal(validateDemoRide(details).ok,true);
 assert.equal(validateDemoRide({...details,date:"2026-12-30"}).ok,false);
 assert.equal(validateDemoRide({...details,cutoff:"09:00"}).ok,false);
 assert.equal(validateDemoRide(details,"2026-12-30T22:00:00Z").ok,true);
 assert.equal(validateDemoRide({...details,timezone:"America/New_York"},"2026-12-30T22:00:00Z").ok,false);
 assert.equal(validateDemoRide({...details,date:"2027-02-31"}).ok,false);
 assert.equal(validateDemoRide({...details,dropoff:details.pickup}).ok,false);
 assert.equal(validateDemoRide({...details,pickup:"Actual address"}).ok,false);
 const req=makeDemoRide(details);
 assert.equal(req.status,"REQUESTED");assert.equal(req.booking_confirmed,false);assert.equal(req.dispatch_confirmed,false);assert.equal(req.payment_processed,false);
 assert.equal(req.business_name,D.business);
 assert.equal(req.contact_phone,undefined);
 assert.equal(makeDemoRide({...details,includePhone:true,sharePhone:false}),null);
 const consented=makeDemoRide({...details,includePhone:true,sharePhone:true});
 assert.equal(consented.contact_phone,"202-555-0142");assert.equal(consented.share_consent,true);assert.equal(consented.contact_phone_verified,false);
 assert.equal(makeDemoRide({...details,date:"2026-12-30"}),null);
 assert.equal(decideDemoRide(req,"ACCEPTED").status,"ACCEPTED");assert.equal(decideDemoRide(req,"ACCEPTED").business_accepted,true);assert.equal(decideDemoRide(req,"ACCEPTED").booking_confirmed,false);
 assert.equal(decideDemoRide(req,"DECLINED").status,"DECLINED");
 assert.equal(decideDemoRide(decideDemoRide(req,"ACCEPTED"),"DECLINED").status,"ACCEPTED");
 assert.equal(decideDemoRide(req,"DISPATCHED"),req);
 assert.equal(privatePreviewTab("advance-ride-demo"),"advance-ride-demo");
 const ui=readFileSync("src/pages/PrivateAdvanceRideDemo.jsx","utf8"),lab=readFileSync("src/pages/OnboardingLab.jsx","utf8");
 assert.match(lab,/if\(preview==="advance-ride-demo"\)return <PrivateSignupWorkspace key=\{owner\}/);
 assert.match(ui,/Add to Home \(optional\)/);
 assert.deepEqual(demoHomePins([],["saved-taxi"],{action:"add",id:"saved-hvac"}),[]);
 const pinned=demoHomePins([],["saved-taxi","saved-hvac"],{action:"add",id:"saved-taxi"});
 assert.deepEqual(demoHomePins(pinned,["saved-taxi","saved-hvac"],{action:"add",id:"saved-taxi"}),["saved-taxi"]);
 assert.deepEqual(demoHomePins(["saved-taxi","saved-hvac"],["saved-taxi","saved-hvac"],{action:"move",id:"saved-hvac",direction:-1}),["saved-hvac","saved-taxi"]);
 assert.deepEqual(demoHomePins(["saved-taxi"],["saved-taxi"],{action:"remove",id:"saved-taxi"}),[]);
 assert.equal(demoHomeBusiness("saved-hvac",[]),null);
 assert.equal(makeDemoHvac({...details,zip:"00003",problem:"No cooling",urgency:"Routine appointment"}),null);
 assert.equal(makeDemoHvac({...details,problem:"No cooling",urgency:"Routine appointment"}).service,"hvac");
 assert.equal(DEMO_SHARE_DESTINATION,"/customer/rolodex?code="+DEMO_SHARE_CODE);
 assert.equal(demoShareProvider(DEMO_SHARE_CODE).name,D.business);
 assert.equal(demoShareProvider("SW-OTHER"),null);
 assert.equal(demoRideMatches("00001",[]).saved.length,0);
 assert.equal(demoRideMatches("00001",["saved-taxi"]).saved[0].name,D.business);
 assert.match(ui,/Add to Rolodex \(simulation\)/);
 assert.match(ui,/Simulate verified account/);
 assert.match(ui,/No eligible provider in this sample ZIP/);
 assert.equal(demoRideMatches("00001").saved[0].id,"saved-taxi");
 assert.equal(demoRideMatches("00002").saved.length,0);
 assert.deepEqual(demoRideMatches("00003"),{saved:[],network:[]});
 assert.equal(demoRideProvider("00001","wrong-service"),null);
 assert.equal(demoRideProvider("00001","unverified"),null);
 assert.equal(demoRideProvider("00003","inactive"),null);
 assert.equal(makeDemoRide({...details,zip:"00002"}),null);
 assert.equal(makeDemoRide({...details,zip:"00002",providerId:"network-taxi"}).business_name,"Harbor Taxi (FICTIONAL)");
 assert.match(ui,/Confirm sample request/);
 assert.match(ui,/Confirm simulated decision/);
 assert.match(ui,/Return trips require a separate request/);
 assert.match(ui,/Self-reported sample number only; no verification or SMS/);
 assert.match(ui,/Explicitly share this fictional number only with/);
 assert.doesNotMatch(ui,/api\.|fetch\(|localStorage|navigator\.geolocation|window\.open/);
});

test("private actionable Home card requires current verified explicit action and owner; normal Home is empty",()=>{
 const rows=demoActionableAttention(DEMO_ATTENTION_ROWS,DEMO_ATTENTION_OWNER);
 assert.deepEqual(rows.map(x=>x.id),["demo-ticket-declined","demo-invoice-overdue","demo-billing-expiry"]);
 assert.deepEqual(demoActionableAttention([],DEMO_ATTENTION_OWNER),[]);
 assert.deepEqual(demoActionableAttention(DEMO_ATTENTION_ROWS,"other"),[]);
 assert.deepEqual(demoActionableAttention(DEMO_ATTENTION_ROWS,DEMO_ATTENTION_OWNER,"2026-12-30T15:06:00Z"),[]);
 assert.deepEqual(demoActionableAttention([...DEMO_ATTENTION_ROWS,...DEMO_ATTENTION_ROWS],DEMO_ATTENTION_OWNER),rows);
 const ui=read("src/pages/PrivateAdvanceRideDemo.jsx"),css=read("src/pages/PrivateAdvanceRideDemo.css");
 assert.match(ui,/attentionDemo,setAttentionDemo\]=useState\(false\)/);
 assert(ui.indexOf("sw-home-demo-greeting")<ui.indexOf("sw-home-demo-attention")&&ui.indexOf("sw-home-demo-attention")<ui.indexOf("sw-home-demo-calendar"));
 assert.match(css,/prefers-reduced-motion:reduce/);
 assert.doesNotMatch(ui,/api\.|fetch\(/);
});

test("interactive founder demo shares one synthetic business journey across roles without external actions",()=>{
 const ui=read("src/pages/PrivateAdvanceRideDemo.jsx"),model=read("src/components/private/demoBusinessJourney.mjs"),lab=read("src/pages/OnboardingLab.jsx");
 assert.match(lab,/Interactive demo workspace/);assert.match(ui,/selectDemoJourney\(journey,\{role:"CUSTOMER"\}\)/);assert.match(ui,/selectDemoJourney\(journey,\{role:"BUSINESS",providerId:businessId\}\)/);
 assert.match(ui,/aria-label="Synthetic workspace role"/);assert.match(ui,/customerView\.attention/);assert.match(ui,/customerView\.invoice/);assert.match(ui,/customer_details_held/);assert.match(ui,/businessView\.actions/);
 assert.doesNotMatch(ui,/api\.|fetch\(|localStorage|sessionStorage/);assert.doesNotMatch(model,/api\.|fetch\(|localStorage|sessionStorage/);
});

import {parseTerritoryZipList,ownerTerritoryReceipt,verifiedTerritorySave,TERRITORY_ZIP_LIMIT} from "../src/components/business/exactTerritoryModel.mjs";
test("owner territory requires server authority, combined default and exact ZIP-only opt-in",()=>{
 const receipt={business_id:7,mode:"COMBINED",recommended_mode:"COMBINED",radius_evidence:"LOCAL_POSTAL_DATA_AVAILABLE",radius_basis:"ZIP_CENTROID_STRAIGHT_LINE",zip_codes:["36117","00501"],can_edit:true,base_zip:"36117",service_radius_miles:250,effective_service_radius_miles:200,coverage_availability_verified:false};
 assert.deepEqual(parseTerritoryZipList("36117, 00501\n36116"),{valid:true,zipCodes:["36117","00501","36116"]});
 assert.equal(parseTerritoryZipList("36117 36117").valid,false);assert.equal(parseTerritoryZipList("36117-1234").valid,false);assert.equal(parseTerritoryZipList("AL").valid,false);
 assert.equal(parseTerritoryZipList(Array.from({length:TERRITORY_ZIP_LIMIT+1},(_,i)=>String(i).padStart(5,"0")).join(",")).valid,false);
 assert.deepEqual(parseTerritoryZipList(""),{valid:true,zipCodes:[]});
 for(const bad of [{...receipt,can_edit:false},{...receipt,coverage_availability_verified:true},{...receipt,recommended_mode:"EXPLICIT_ZIP"},{...receipt,radius_evidence:"VERIFIED"},{...receipt,radius_basis:"DRIVING"},{...receipt,effective_service_radius_miles:201},{...receipt,effective_service_radius_miles:undefined}])assert.equal(ownerTerritoryReceipt(bad,7),null);
 assert.equal(ownerTerritoryReceipt(receipt,8),null);assert.equal(ownerTerritoryReceipt(receipt,7).recommendedMode,"COMBINED");assert.equal(ownerTerritoryReceipt(receipt,7).effectiveRadius,200);
 assert.equal(verifiedTerritorySave(receipt,7,"ZIP_ONLY",["36117","00501"]),null);assert.equal(verifiedTerritorySave(receipt,7,"COMBINED",["36117"]),null);assert.deepEqual(verifiedTerritorySave(receipt,7,"COMBINED",["00501","36117"]).zipCodes,["36117","00501"]);
 assert.equal(verifiedTerritorySave({...receipt,mode:"LEGACY",zip_codes:[]},7,"COMBINED",[]),null);assert.deepEqual(verifiedTerritorySave({...receipt,mode:"ZIP_ONLY",radius_evidence:"NOT_APPLICABLE",zip_codes:[]},7,"ZIP_ONLY",[]).zipCodes,[]);
 const editor=read("src/components/business/BusinessExactTerritoryEditor.jsx"),settings=read("src/pages/SboSettings.jsx");
 assert.match(editor,/api.patch\(.*territory\//);assert.match(editor,/\{mode:expectedMode,zip_codes:expected\}/);assert.match(editor,/confirmed/);assert.match(editor,/receipt.mode==="LEGACY"\?receipt.recommendedMode:receipt.mode/);assert.match(editor,/No additional ZIPs/);assert.match(editor,/An empty ZIP-only territory stops all matching/);assert.match(settings,/BusinessExactTerritoryEditor/);
 assert.doesNotMatch(editor,/localStorage|service_radius_miles:|base_zip:/);
});
