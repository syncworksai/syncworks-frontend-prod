import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {newBoard,storageKey,normalizeBoard,readBoard,progress,rewardReady,yearDay,setGoal,setReflection,inputNumber,parseBoardImport} from "../src/pages/privateVisionBoardModel.mjs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("six generic pillars, no actual amount or fabricated baseline",()=>{
 const board=newBoard();assert.equal(board.goals.length,6);
 assert.equal(new Set(board.goals.map(g=>g.id)).size,6);
 assert.ok(board.goals.every(g=>g.target===null&&g.current===null&&g.milestones.length===4&&progress(g)===null));
});
test("private device key is scoped, identity required and malformed storage falls back",()=>{
 assert.notEqual(storageKey("one"),storageKey("two"));
 assert.equal(storageKey(""),null);assert.equal(storageKey(null),null);
 const fake={getItem:key=>key===storageKey("one")?JSON.stringify({...newBoard(),title:"First board"}):"bad"};
 assert.equal(readBoard(fake,storageKey("one")).title,"First board");
 assert.equal(readBoard(fake,storageKey("two")).title,"2027 Vision");
 assert.equal(readBoard({getItem(){throw Error("blocked")}},storageKey("one")).title,"2027 Vision");
});
test("progress and reward need explicit actual measurement and affordability",()=>{
 let g={...newBoard().goals[0],reward:"Example reward",target:100,current:99.8,affordable:true};
 assert.equal(progress(g),99);assert.equal(rewardReady(g),false);
 g.current=100;g.affordable=false;assert.equal(rewardReady(g),false);
 g.affordable=true;assert.equal(rewardReady(g),true);
 assert.equal(progress({...g,current:null}),null);assert.equal(progress({...g,target:0}),null);
 assert.equal(progress({...g,current:200}),100);
 assert.equal(inputNumber(""),null);assert.equal(inputNumber("0"),0);assert.equal(inputNumber("-1"),null);
});
test("year day is clamped before and after 2027",()=>{
 assert.equal(yearDay(new Date(2026,11,31)),0);assert.equal(yearDay(new Date(2027,0,1)),1);
 assert.equal(yearDay(new Date(2027,11,31)),365);assert.equal(yearDay(new Date(2028,0,1)),365);
});
test("goal updates and quarter milestones preserve other goals; reject invalid state",()=>{
 let board=setGoal(newBoard(),"income",{objective:"Example",current:25,target:100,milestones:[{text:"Step 1",done:true},{text:"",done:true}]});
 assert.equal(board.goals[0].milestones[0].done,true);assert.equal(board.goals[0].milestones[1].done,false);
 assert.equal(progress(board.goals[0]),25);assert.equal(board.goals[1].current,null);
 board=normalizeBoard({...board,goals:[{id:"income",title:"",current:-5,target:"100"}]});
 assert.equal(board.goals[0].title,"Income");assert.equal(board.goals[0].current,null);assert.equal(board.goals[0].target,null);
});
test("separate action owners, month updates and bounded jpeg only",()=>{
 let board=normalizeBoard({...newBoard(),actions:[{id:"a",owner:0,goal:"income",text:"Plan",done:true},{id:"b",owner:1,goal:"family",text:"Review",done:false},{id:"c",owner:4,goal:"income",text:"Invalid"}]});assert.equal(board.actions.length,2);assert.equal(board.actions[1].owner,1);
 board=setReflection(board,{month:0,goal:"family",win:"Example",photo:"data:image/jpeg;base64,AA=="});
 board=setReflection(board,{month:0,goal:"family",win:"Updated",photo:"data:image/svg+xml,unsafe"});
 assert.equal(board.reflections.length,1);assert.equal(board.reflections[0].win,"Updated");assert.equal(board.reflections[0].photo,"");
 board=setReflection(board,{month:1,goal:"health",photo:"https://other.invalid/image"});assert.equal(board.reflections[1].photo,"");
});
test("founder route and personal menu only; no API or upload path in board",()=>{
 const app=read("src/App.jsx"),workspace=read("src/components/customer/CustomerWorkspace.jsx"),page=read("src/pages/PrivateVisionBoard.jsx");
 assert.match(app,/path="\/customer\/vision-board" element=\{<ProtectedRoute founderOnly><PrivateVisionBoard/);
 assert.match(workspace,/privateExecutivePilot && panel === "personal" \? \[\["Vision Board"/);
 assert.match(workspace,/privateExecutivePilot\?\[\["Vision Board","\/customer\/vision-board",Sparkles\]\]/);
 assert.doesNotMatch(page,/\bfetch\s*\(|\baxios\b|\.post\(|\/api\//);
 assert.match(page,/storageKey\(ownerId\)/);
 assert.match(page,/if\(!storageKey\(id\)\)return <Navigate/);
});

test("local import validates version, six unique goals and amounts before replacement",()=>{
 const b=newBoard();b.title="Example imported";
 assert.equal(parseBoardImport(JSON.stringify(b)).title,"Example imported");
 assert.throws(()=>parseBoardImport("not JSON"));
 assert.throws(()=>parseBoardImport(JSON.stringify({...b,version:2})));
 assert.throws(()=>parseBoardImport(JSON.stringify({...b,goals:b.goals.slice(0,5)})));
 assert.throws(()=>parseBoardImport(JSON.stringify({...b,goals:b.goals.map(g=>({...g,current:"1"}))})));
});
