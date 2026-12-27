import {test} from 'node:test';
import assert from 'node:assert/strict';
import {scales} from './chart.mjs';
test('chart keeps every topic inside the plot, with 100 above 0',()=>{
 const topics=[{elapsed_minutes:0,duration_minutes:8},{elapsed_minutes:30,duration_minutes:10}];
 const {x,y,end,pad}=scales(topics,400,220);
 assert.equal(end,40);assert.equal(x(0),pad.left);assert.equal(x(40),400-pad.right);
 assert.equal(y(100),pad.top);assert.equal(y(0),220-pad.bottom);assert.ok(y(75)<y(45));
});
