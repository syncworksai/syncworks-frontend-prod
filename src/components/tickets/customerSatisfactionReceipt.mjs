// No locally inferred satisfaction. Only exact server-owned ticket receipt.
export function satisfactionReceipt(payload,ticketId){
 const id=Number(ticketId);
 if(!Number.isSafeInteger(id)||id<=0||payload?.ticket_id!==id||typeof payload.eligible!=="boolean"||typeof payload.submitted!=="boolean")return null;
 if(payload.submitted&&payload.eligible)return null;
 const rating=payload.rating;
 if(payload.submitted?(!Number.isInteger(rating)||rating<1||rating>5):rating!==null)return null;
 return {ticketId:id,eligible:payload.eligible,submitted:payload.submitted,rating};
}
export function satisfactionSubmission(receipt,ticketId,rating,confirmed){
 if(confirmed!==true||receipt?.ticketId!==Number(ticketId)||receipt?.eligible!==true||receipt?.submitted!==false||!Number.isInteger(rating)||rating<1||rating>5)return null;
 return {rating};
}
