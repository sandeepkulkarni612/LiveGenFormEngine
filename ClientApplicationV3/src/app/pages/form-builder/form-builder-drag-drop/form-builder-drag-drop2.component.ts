import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  DragDropModule,
  CdkDragDrop,
  moveItemInArray
} from '@angular/cdk/drag-drop';

interface FormField {
  id: string
  type: string
  name: string
  label: string

  fields?: FormField[]
  options?: string[]

  isRequired: boolean
  isEnable: boolean
  isVisible: boolean
  readonly: boolean

  regexPattern: string
  controlCss: string
  errorMessage: string
}

@Component({
  selector: 'app-form-builder',
  standalone: true,
  imports: [CommonModule, FormsModule, DragDropModule],

  template: `

<div class="flex gap-6 p-6 h-screen bg-gray-100">

<!-- FORM DESIGNER -->

<div class="flex-1 bg-white p-6 rounded shadow">

<h2 class="text-xl font-bold mb-4">Form Designer</h2>

<div
cdkDropList
id="formList"
[cdkDropListData]="designedFields"
[cdkDropListConnectedTo]="['controlsList']"
(cdkDropListDropped)="dropRoot($event)"
class="border-2 border-dashed border-blue-400 p-4 rounded min-h-[350px]">

<div *ngIf="designedFields.length==0" class="text-gray-400 text-center py-10">
Drag fields here
</div>

<div
*ngFor="let field of designedFields; let i=index"
class="border p-3 mb-3 rounded bg-white shadow"
cdkDrag
[cdkDragData]="field">

<div class="flex justify-between">

<div>
<div class="font-semibold">{{field.label}}</div>
<div class="text-xs text-gray-500">{{field.type}}</div>
</div>

<div class="flex gap-2">

<button class="px-2 py-1 bg-yellow-400 text-white text-xs rounded"
(click)="editField(i)">
Edit
</button>

<button class="px-2 py-1 bg-red-500 text-white text-xs rounded"
(click)="removeField(i)">
Remove
</button>

</div>

</div>

<!-- SECTION OR REPEATER -->

<div
*ngIf="field.type=='section'||field.type=='repeater'"
cdkDropList
[cdkDropListData]="field.fields"
[cdkDropListConnectedTo]="['controlsList']"
(cdkDropListDropped)="dropInside($event,field)"
class="mt-3 border-2 border-dashed border-purple-400 p-3 rounded">

<div *ngIf="!field.fields?.length" class="text-xs text-gray-400">
Drag controls here
</div>

<div
*ngFor="let f of field.fields"
class="border p-2 mb-2 rounded bg-gray-50"
cdkDrag
[cdkDragData]="f">

{{f.label}}

</div>

</div>

</div>

</div>

<button
class="mt-5 px-5 py-2 bg-blue-600 text-white rounded"
(click)="generateJSON()">

Generate JSON

</button>

<pre *ngIf="generatedJSON"
class="mt-4 bg-black text-green-400 p-4 text-xs rounded max-h-[300px] overflow-auto">

{{generatedJSON | json}}

</pre>

</div>


<!-- CONTROLS -->

<div class="w-[300px] bg-white p-6 rounded shadow">

<h3 class="font-semibold mb-4">Controls</h3>

<div
cdkDropList
id="controlsList"
[cdkDropListConnectedTo]="['formList']"
class="space-y-2">

<div
*ngFor="let c of controls"
cdkDrag
[cdkDragData]="c"
class="p-3 bg-sky-100 border rounded cursor-move">

{{c.icon}} {{c.label}}

</div>

</div>

</div>

</div>


<!-- EDIT MODAL -->

<div
*ngIf="editing"
class="fixed inset-0 bg-black/40 flex items-center justify-center">

<div class="bg-white w-[350px] p-6 rounded shadow">

<h3 class="font-bold mb-4">Edit Field</h3>

<label>Label</label>
<input class="w-full border p-2 mb-3"
[(ngModel)]="editData.label">

<label>Name</label>
<input class="w-full border p-2 mb-3"
[(ngModel)]="editData.name">

<label class="flex gap-2 mb-2">
<input type="checkbox" [(ngModel)]="editData.isRequired">
Required
</label>

<label class="flex gap-2 mb-2">
<input type="checkbox" [(ngModel)]="editData.readonly">
Readonly
</label>

<div class="flex gap-3 mt-4">

<button
class="flex-1 bg-green-600 text-white py-2 rounded"
(click)="saveEdit()">
Save
</button>

<button
class="flex-1 bg-gray-400 text-white py-2 rounded"
(click)="cancelEdit()">
Cancel
</button>

</div>

</div>

</div>

`,

styles: [`
.cdk-drag-preview{z-index:10000!important}
.cdk-drag-placeholder{opacity:0}
`]

})

export class FormBuilderDragDropComponent2 {

designedFields: FormField[] = []

generatedJSON:any = null

editing=false
editIndex=-1
editData:any={}

controls=[

{icon:'📝',type:'text',label:'Text Input'},
{icon:'📧',type:'email',label:'Email'},
{icon:'🔢',type:'number',label:'Number'},
{icon:'📅',type:'date',label:'Date'},
{icon:'📋',type:'select',label:'Dropdown'},
{icon:'☑️',type:'checkbox',label:'Checkbox'},
{icon:'📂',type:'section',label:'Section'},
{icon:'🔁',type:'repeater',label:'Repeater'}

]

createField(c:any):FormField{

return{

id:'field_'+Date.now(),

type:c.type,
label:c.label,

name:c.type+'_'+Date.now(),

fields:(c.type=='section'||c.type=='repeater')?[]:undefined,

options:[],

isRequired:false,
isEnable:true,
isVisible:true,
readonly:false,

regexPattern:'',
controlCss:'form-control',
errorMessage:c.label+' required'

}

}

dropRoot(event:CdkDragDrop<any>){

if(event.previousContainer===event.container){

moveItemInArray(
this.designedFields,
event.previousIndex,
event.currentIndex
)

return
}

const control=event.item.data

this.designedFields.push(
this.createField(control)
)

}

dropInside(event:CdkDragDrop<any>,parent:FormField){

if(!parent.fields) parent.fields=[]

if(event.previousContainer===event.container){

moveItemInArray(
parent.fields,
event.previousIndex,
event.currentIndex
)

}
else{

const control=event.item.data

parent.fields.push(
this.createField(control)
)

}

}

removeField(i:number){
this.designedFields.splice(i,1)
}

editField(i:number){

this.editIndex=i
this.editData={...this.designedFields[i]}
this.editing=true

}

saveEdit(){

this.designedFields[this.editIndex]={...this.editData}
this.cancelEdit()

}

cancelEdit(){

this.editing=false
this.editIndex=-1

}

generateJSON(){

const convert=(f:any)=>{

const obj:any={

type:f.type,
label:f.label,
name:f.name,

isRequired:f.isRequired,
isEnable:f.isEnable,
isVisible:f.isVisible,
readonly:f.readonly,

regexPattern:f.regexPattern,
controlCss:f.controlCss

}

if(f.options?.length)
obj.options=f.options

if(f.fields?.length)
obj.fields=f.fields.map(convert)

return obj

}

this.generatedJSON={

id:"generatedForm",
title:"Generated Form",
type:"section",
layout:"vertical",

fields:this.designedFields.map(convert)

}

}

}