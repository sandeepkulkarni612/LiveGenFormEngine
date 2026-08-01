// export const fieldServiceFormSchema =
// {
//   "id": "serviceJob",
//   "formCode": "FIELD-SVC-001",
//   "title": "Field Service Job",
//   "type": "section",
//   "layout": "vertical",
//   "isEnable": true,
//   "fieldLock": false,
//   "isVisible": true,
//   "readonly": false,
//   "fields": [],
//   "children": [
//     {
//       "id": "customerSection",
//       "formCode": "FIELD-CUST-001",
//       "title": "Customer Details",
//       "type": "section",
//       "layout": "vertical",
//       "isEnable": true,
//       "fieldLock": false,
//       "isVisible": true,
//       "readonly": false,
//       "fields": [],
//       "children": [
//         {
//           "id": "customerBillingSection",
//           "formCode": "FIELD-BILL-001",
//           "title": "Billing Information",
//           "type": "section",
//           "layout": "vertical",
//           "isEnable": true,
//           "fieldLock": false,
//           "isVisible": true,
//           "readonly": false,
//           "fields": [
//             {
//               "type": "text",
//               "label": "Billing Name",
//               "name": "billingName",
//               "dataType": "varchar",
//               "isRequired": true,
//               "isEnable": true,
//               "fieldLock": false,
//               "isVisible": true,
//               "readonly": false,
//               "placeholder": "Billing Name",
//               "errorMessage": "Billing Name is required",
//               "regexPattern": "",
//               "controlCss": "form-control"
//             },
//             {
//               "type": "textarea",
//               "label": "Billing Address",
//               "name": "billingAddress",
//               "dataType": "text",
//               "isRequired": true,
//               "isEnable": true,
//               "fieldLock": false,
//               "isVisible": true,
//               "readonly": false,
//               "placeholder": "Billing Address",
//               "errorMessage": "Billing Address is required",
//               "regexPattern": "",
//               "controlCss": "form-control"
//             }
//           ],
//           "children": [
//             {
//               "id": "taxSection",
//               "formCode": "FIELD-TAX-001",
//               "title": "Tax Details",
//               "type": "section",
//               "layout": "vertical",
//               "isEnable": true,
//               "fieldLock": false,
//               "isVisible": true,
//               "readonly": false,
//               "fields": [
//                 {
//                   "type": "text",
//                   "label": "GST Number",
//                   "name": "gstNumber",
//                   "dataType": "varchar",
//                   "isRequired": true,
//                   "isEnable": true,
//                   "fieldLock": false,
//                   "isVisible": true,
//                   "readonly": false,
//                   "placeholder": "GST Number",
//                   "errorMessage": "GST Number is required",
//                   "regexPattern": "",
//                   "controlCss": "form-control"
//                 },
//                 {
//                   "type": "text",
//                   "label": "PAN Number",
//                   "name": "panNumber",
//                   "dataType": "varchar",
//                   "isRequired": true,
//                   "isEnable": true,
//                   "fieldLock": false,
//                   "isVisible": true,
//                   "readonly": false,
//                   "placeholder": "PAN Number",
//                   "errorMessage": "PAN Number is required",
//                   "regexPattern": "",
//                   "controlCss": "form-control"
//                 }
//               ],
//               "children": []
//             }
//           ]
//         }
//       ]
//     },
//     {
//       "id": "inspectionSection",
//       "formCode": "FIELD-INSP-001",
//       "title": "Site Inspection",
//       "type": "section",
//       "layout": "vertical",
//       "isEnable": true,
//       "fieldLock": false,
//       "isVisible": true,
//       "readonly": false,
//       "fields": [],
//       "children": [
//         {
//           "id": "equipmentSection",
//           "formCode": "FIELD-EQUIP-001",
//           "title": "Equipment List",
//           "type": "repeatable-section",
//           "layout": "vertical",
//           "minItems": 1,
//           "isEnable": true,
//           "fieldLock": false,
//           "isVisible": true,
//           "readonly": false,
//           "fields": [],
//           "children": [
//             {
//               "id": "equipmentChecklistSection",
//               "formCode": "FIELD-CHK-001",
//               "title": "Equipment Checklist",
//               "type": "section",
//               "layout": "vertical",
//               "isEnable": true,
//               "fieldLock": false,
//               "isVisible": true,
//               "readonly": false,
//               "fields": [
//                 {
//                   "type": "checkbox",
//                   "label": "Power Check",
//                   "name": "powerCheck",
//                   "dataType": "boolean",
//                   "isRequired": true,
//                   "isEnable": true,
//                   "fieldLock": false,
//                   "isVisible": true,
//                   "readonly": false,
//                   "placeholder": "Power Check",
//                   "errorMessage": "Power Check is required",
//                   "regexPattern": "",
//                   "controlCss": "form-control"
//                 },
//                 {
//                   "type": "checkbox",
//                   "label": "Cable Check",
//                   "name": "cableCheck",
//                   "dataType": "boolean",
//                   "isRequired": true,
//                   "isEnable": true,
//                   "fieldLock": false,
//                   "isVisible": true,
//                   "readonly": false,
//                   "placeholder": "Cable Check",
//                   "errorMessage": "Cable Check is required",
//                   "regexPattern": "",
//                   "controlCss": "form-control"
//                 }
//               ],
//               "children": [
//                 {
//                   "id": "repairDetailsSection",
//                   "formCode": "FIELD-REP-001",
//                   "title": "Repair Details",
//                   "type": "conditional-section",
//                   "layout": "vertical",
//                   "isEnable": true,
//                   "fieldLock": false,
//                   "isVisible": true,
//                   "readonly": false,
//                   "visibleIf": {
//                     "field": "powerCheck",
//                     "value": false
//                   },
//                   "fields": [
//                     {
//                       "type": "textarea",
//                       "label": "Repair Notes",
//                       "name": "repairNotes",
//                       "dataType": "text",
//                       "isRequired": true,
//                       "isEnable": true,
//                       "fieldLock": false,
//                       "isVisible": true,
//                       "readonly": false,
//                       "placeholder": "Repair Notes",
//                       "errorMessage": "Repair Notes is required",
//                       "regexPattern": "",
//                       "controlCss": "form-control"
//                     },
//                     {
//                       "type": "file",
//                       "label": "Upload Repair Image",
//                       "name": "repairImage",
//                       "dataType": "file",
//                       "multiple": false,
//                       "isRequired": true,
//                       "isEnable": true,
//                       "fieldLock": false,
//                       "isVisible": true,
//                       "readonly": false,
//                       "placeholder": "Upload Repair Image",
//                       "errorMessage": "Repair Image is required",
//                       "regexPattern": "",
//                       "controlCss": "form-control"
//                     }
//                   ],
//                   "children": [
//                     {
//                       "id": "replacementSection",
//                       "formCode": "FIELD-REPLACE-001",
//                       "title": "Replacement Parts",
//                       "type": "repeatable-section",
//                       "layout": "vertical",
//                       "minItems": 1,
//                       "isEnable": true,
//                       "fieldLock": false,
//                       "isVisible": true,
//                       "readonly": false,
//                       "fields": [
//                         {
//                           "type": "text",
//                           "label": "Part Name",
//                           "name": "partName",
//                           "dataType": "varchar",
//                           "isRequired": true,
//                           "isEnable": true,
//                           "fieldLock": false,
//                           "isVisible": true,
//                           "readonly": false,
//                           "placeholder": "Part Name",
//                           "errorMessage": "Part Name is required",
//                           "regexPattern": "",
//                           "controlCss": "form-control"
//                         },
//                         {
//                           "type": "number",
//                           "label": "Part Cost",
//                           "name": "partCost",
//                           "dataType": "decimal",
//                           "isRequired": true,
//                           "isEnable": true,
//                           "fieldLock": false,
//                           "isVisible": true,
//                           "readonly": false,
//                           "placeholder": "Part Cost",
//                           "errorMessage": "Part Cost is required",
//                           "regexPattern": "",
//                           "controlCss": "form-control"
//                         }
//                       ],
//                       "children": []
//                     }
//                   ]
//                 }
//               ]
//             }
//           ]
//         }
//       ]
//     },
//     {
//       "id": "approvalSection",
//       "formCode": "FIELD-APPR-001",
//       "title": "Customer Approval",
//       "type": "section",
//       "layout": "vertical",
//       "isEnable": true,
//       "fieldLock": false,
//       "isVisible": true,
//       "readonly": false,
//       "fields": [],
//       "children": [
//         {
//           "id": "managerApprovalSection",
//           "formCode": "FIELD-MGR-001",
//           "title": "Manager Approval",
//           "type": "section",
//           "layout": "vertical",
//           "isEnable": true,
//           "fieldLock": false,
//           "isVisible": true,
//           "readonly": false,
//           "fields": [
//             {
//               "type": "text",
//               "label": "Manager Name",
//               "name": "managerName",
//               "dataType": "varchar",
//               "isRequired": true,
//               "isEnable": true,
//               "fieldLock": false,
//               "isVisible": true,
//               "readonly": false,
//               "placeholder": "Manager Name",
//               "errorMessage": "Manager Name is required",
//               "regexPattern": "",
//               "controlCss": "form-control"
//             },
//             {
//               "type": "signature",
//               "label": "Manager Signature",
//               "name": "managerSignature",
//               "dataType": "varchar",
//               "isRequired": true,
//               "isEnable": true,
//               "fieldLock": false,
//               "isVisible": true,
//               "readonly": false,
//               "placeholder": "Manager Signature",
//               "errorMessage": "Manager Signature is required",
//               "regexPattern": "",
//               "controlCss": "form-control"
//             }
//           ],
//           "children": [
//             {
//               "id": "finalVerificationSection",
//               "formCode": "FIELD-FINAL-001",
//               "title": "Final Verification",
//               "type": "section",
//               "layout": "vertical",
//               "isEnable": true,
//               "fieldLock": false,
//               "isVisible": true,
//               "readonly": false,
//               "fields": [
//                 {
//                   "type": "checkbox",
//                   "label": "Verified",
//                   "name": "isVerified",
//                   "dataType": "boolean",
//                   "isRequired": true,
//                   "isEnable": true,
//                   "fieldLock": false,
//                   "isVisible": true,
//                   "readonly": false,
//                   "placeholder": "Verified",
//                   "errorMessage": "Verification is required",
//                   "regexPattern": "",
//                   "controlCss": "form-control"
//                 }
//               ],
//               "children": []
//             }
//           ]
//         }
//       ]
//     }
//   ]
// }