import {renderToStaticMarkup} from "react-dom/server";
import {hierarchyOptions} from "./HierarchyOptions.js";
import assert from "node:assert/strict";
import {test} from "node:test";
import {flattenHierarchy,summarizeHierarchy} from "./hierarchy.js";

const nodes=[
  {id:"root",name:"Root",parentId:null},
  {id:"child",name:"Child",parentId:"root"},
  {id:"leaf",name:"Leaf",parentId:"child"},
  {id:"empty",name:"Empty",parentId:null},
];

test("flattenHierarchy keeps parent-first order and depth",()=>{
  assert.deepEqual(flattenHierarchy(nodes).map(node=>[node.id,node.depth]),[["root",0],["child",1],["leaf",2],["empty",0]]);
});

test("summarizeHierarchy counts matching items across descendants",()=>{
  const items=[{category:"leaf"},{category:"child"},{category:"other"}];
  const summary=summarizeHierarchy(nodes,items,(item,node)=>item.category===node.id);
  assert.deepEqual(summary.map(node=>[node.id,node.count]),[["root",2],["child",2],["leaf",1]]);
});

test("hierarchy preserves sibling order, ignores orphan roots and counts each item once",()=>{
  const unordered=[nodes[2],nodes[1],nodes[0],nodes[3],{id:"orphan",name:"Orphan",parentId:"missing"}];
  assert.deepEqual(flattenHierarchy(unordered).map(n=>n.id),["root","child","leaf","empty"]);
  assert.deepEqual(flattenHierarchy([]),[]);
  assert.deepEqual(flattenHierarchy(unordered,"child",4).map(n=>[n.id,n.depth]),[["leaf",4]]);
  assert.deepEqual(summarizeHierarchy(unordered,[{ids:["root","leaf"]}],(item,node)=>item.ids.includes(node.id)).map(n=>[n.id,n.count]),[["root",1],["child",1],["leaf",1]]);
  assert.deepEqual(summarizeHierarchy(unordered,[],()=>true),[]);
});

test("descendant collection supports multiple or missing roots and terminates on cycles",async()=>{
  const {descendantIds}=await import("./hierarchy.js");
  assert.deepEqual([...descendantIds([...nodes].reverse(),["root","missing"])],["root","missing","child","leaf"]);
  assert.deepEqual([...descendantIds(nodes,[])],[]);
  assert.deepEqual([...descendantIds([{id:"a",parentId:"b"},{id:"b",parentId:"a"}],["a"])],["a","b"]);
});

test("select options keep depth and submission values after excluding a parent",()=>{
  const options=flattenHierarchy(nodes).filter(node=>node.id!=="root").slice(0,2);
  assert.equal(renderToStaticMarkup(hierarchyOptions(options)),
    '<option value="child">　Child</option><option value="leaf">　　Leaf</option>');
  assert.equal(renderToStaticMarkup(hierarchyOptions(options,"name",name=>name.toUpperCase())),
    '<option value="Child">　CHILD</option><option value="Leaf">　　LEAF</option>');
});
