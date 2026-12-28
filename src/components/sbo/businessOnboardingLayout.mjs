// Phone-specific onboarding values never treat booleans or their legacy text as contact data.
export function onboardingPhoneValue(value){
 if(typeof value!=="string")return "";
 const text=value.trim();
 return /^(?:true|false|null|undefined)$/i.test(text)?"":text;
}
export function onboardingFocusScroll(scrollRect,fieldRect,padding=12){
 if(!scrollRect||!fieldRect)return 0;
 const top=scrollRect.top+padding,bottom=scrollRect.bottom-padding;
 if(fieldRect.bottom>bottom)return Math.ceil(fieldRect.bottom-bottom);
 if(fieldRect.top<top)return Math.floor(fieldRect.top-top);
 return 0;
}
