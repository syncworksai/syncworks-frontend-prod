import test from "node:test";
import assert from "node:assert/strict";
import {isCoachingSandbox} from "../src/utils/coachingSandboxGuard.js";

const safe = {
  enabled:"true", sandboxBase:"https://sandbox-api.example.test/api/v1",
  activeBase:"https://sandbox-api.example.test/api/v1/",
  sandboxHost:"sandbox-ui.example.test", currentHost:"sandbox-ui.example.test",
};
test("explicit matching sandbox origins and flag are required",()=>{
  assert.equal(isCoachingSandbox(safe),true);
  for(const patch of [
    {enabled:undefined},{enabled:true},{currentHost:"prod.example.test"},
    {sandboxHost:""},{activeBase:"https://other.example.test/api/v1"},
    {sandboxBase:undefined},{currentHost:null},
  ]) assert.equal(isCoachingSandbox({...safe,...patch}),false);
});
test("known production endpoint, insecure origins, credentials and non-api paths are refused",()=>{
  for(const base of [
    "https://syncworks-backend-prod.onrender.com/api/v1",
    "http://sandbox-api.example.test/api/v1",
    "https://a:b@sandbox-api.example.test/api/v1",
    "https://sandbox-api.example.test/api/v1?token=x",
    "https://sandbox-api.example.test/api/v1#fragment",
    "https://sandbox-api.example.test/other",
  ]) assert.equal(isCoachingSandbox({...safe,sandboxBase:base,activeBase:base}),false);
});
