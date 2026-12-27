import React from "react";
import {useNavigate} from "react-router-dom";
import FounderAudienceDirectory from "./FounderAudienceDirectory";

export default function UsersManager(){
 const navigate=useNavigate();
 return <section className="sw-founder-outreach"><header><h2 className="text-lg font-black">Registered users</h2><p>Verified account contact, roles and business memberships. Select a recipient to review and prepare an internal message.</p></header><button type="button" onClick={()=>navigate("/platform?tab=broadcasts&audience=USERS")}>Message users · one, multiple or all</button>
  <FounderAudienceDirectory audience="USERS" onMessage={id=>navigate("/platform?tab=broadcasts&audience=USERS&target="+id)}/>
 </section>;
}
