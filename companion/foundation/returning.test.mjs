import test from "node:test";
import assert from "node:assert/strict";
import {welcomeBack} from "./returning.mjs";
test("sample requires a known nonnegative interval",()=>{
  for(const value of [undefined,null,NaN,Infinity,-1])assert.equal(welcomeBack(value),null);
});
test("elapsed time at return",()=>{
  for(const [minutes,label] of [[0,"less than a minute"],[1,"1 minute"],[120,"2 hours"],[1440,"1 day"],[3024,"2 days"]])
    assert.ok(welcomeBack(minutes*60000).includes(label+" ago"));
});
