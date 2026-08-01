// export const customerFormSchema2 =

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
//   "fields": [
//     {
//       "type": "hidden",
//       "label": "Job ID",
//       "name": "jobId",
//       "dataType": "varchar",
//       "value": "",
//       "isRequired": true,
//       "isEnable": true,
//       "fieldLock": false,
//       "isVisible": true,
//       "readonly": false,
//       "placeholder": "Job ID",
//       "errorMessage": "Job ID is required",
//       "regexPattern": "",
//       "controlCss": "form-control"
//     },
//     {
//       "type": "date",
//       "label": "Service Date",
//       "name": "serviceDate",
//       "dataType": "date",
//       "isRequired": true,
//       "isEnable": true,
//       "fieldLock": false,
//       "isVisible": true,
//       "readonly": false,
//       "placeholder": "Service Date",
//       "errorMessage": "Service Date is required",
//       "regexPattern": "",
//       "controlCss": "form-control"
//     },
//     {
//       "type": "time",
//       "label": "Start Time",
//       "name": "startTime",
//       "dataType": "timestamp",
//       "isRequired": true,
//       "isEnable": true,
//       "fieldLock": false,
//       "isVisible": true,
//       "readonly": false,
//       "placeholder": "Start Time",
//       "errorMessage": "Start Time is required",
//       "regexPattern": "",
//       "controlCss": "form-control"
//     },
//     {
//       "type": "time",
//       "label": "End Time",
//       "name": "endTime",
//       "dataType": "timestamp",
//       "isRequired": true,
//       "isEnable": true,
//       "fieldLock": false,
//       "isVisible": true,
//       "readonly": false,
//       "placeholder": "End Time",
//       "errorMessage": "End Time is required",
//       "regexPattern": "",
//       "controlCss": "form-control"
//     },
//     {
//       "type": "select",
//       "label": "Priority",
//       "name": "priority",
//       "dataType": "varchar",
//       "optionItems": [
//         {
//           "text": "Low",
//           "value": "Low"
//         },
//         {
//           "text": "Medium",
//           "value": "Medium"
//         },
//         {
//           "text": "High",
//           "value": "High"
//         },
//         {
//           "text": "Critical",
//           "value": "Critical"
//         }
//       ],
//       "isRequired": true,
//       "isEnable": true,
//       "fieldLock": false,
//       "isVisible": true,
//       "readonly": false,
//       "placeholder": "Priority",
//       "errorMessage": "Priority is required",
//       "regexPattern": "",
//       "controlCss": "form-control"
//     }
//   ],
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
//       "fields": [
//         {
//           "type": "text",
//           "label": "Customer Name",
//           "name": "customerName",
//           "dataType": "varchar",
//           "isRequired": true,
//           "isEnable": true,
//           "fieldLock": false,
//           "isVisible": true,
//           "readonly": false,
//           "placeholder": "Customer Name",
//           "errorMessage": "Customer Name is required",
//           "regexPattern": "",
//           "controlCss": "form-control"
//         },
//         {
//           "type": "email",
//           "label": "Customer Email",
//           "name": "customerEmail",
//           "dataType": "varchar",
//           "isRequired": true,
//           "isEnable": true,
//           "fieldLock": false,
//           "isVisible": true,
//           "readonly": false,
//           "placeholder": "Customer Email",
//           "errorMessage": "Customer Email is required",
//           "regexPattern": "",
//           "controlCss": "form-control"
//         }
//       ],
//       "children": [
//         {
//           "id": "customerReferenceSection",
//           "formCode": "FIELD-REF-001",
//           "title": "Customer References",
//           "type": "repeatable-section",
//           "layout": "vertical",
//           "minItems": 1,
//           "isEnable": true,
//           "fieldLock": false,
//           "isVisible": true,
//           "readonly": false,
//           "fields": [
//             {
//               "type": "text",
//               "label": "Reference Name",
//               "name": "referenceName",
//               "dataType": "varchar",
//               "isRequired": true,
//               "isEnable": true,
//               "fieldLock": false,
//               "isVisible": true,
//               "readonly": false,
//               "placeholder": "Reference Name",
//               "errorMessage": "Reference Name is required",
//               "regexPattern": "",
//               "controlCss": "form-control"
//             }
//           ],
//           "children": []
//         },
//         {
//           "id": "customerAssetSection",
//           "formCode": "FIELD-ASSET-001",
//           "title": "Customer Assets",
//           "type": "section",
//           "layout": "vertical",
//           "isEnable": true,
//           "fieldLock": false,
//           "isVisible": true,
//           "readonly": false,
//           "fields": [
//             {
//               "type": "text",
//               "label": "Asset ID",
//               "name": "assetId",
//               "dataType": "varchar",
//               "isRequired": true,
//               "isEnable": true,
//               "fieldLock": false,
//               "isVisible": true,
//               "readonly": false,
//               "placeholder": "Asset ID",
//               "errorMessage": "Asset ID is required",
//               "regexPattern": "",
//               "controlCss": "form-control"
//             }
//           ],
//           "children": [
//             {
//               "id": "warrantySection",
//               "formCode": "FIELD-WARRANTY-001",
//               "title": "Warranty Details",
//               "type": "section",
//               "layout": "vertical",
//               "isEnable": true,
//               "fieldLock": false,
//               "isVisible": true,
//               "readonly": false,
//               "fields": [
//                 {
//                   "type": "checkbox",
//                   "label": "Under Warranty",
//                   "name": "underWarranty",
//                   "dataType": "boolean",
//                   "isRequired": true,
//                   "isEnable": true,
//                   "fieldLock": false,
//                   "isVisible": true,
//                   "readonly": false,
//                   "placeholder": "Under Warranty",
//                   "errorMessage": "Warranty status is required",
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
//       "fields": [
//         {
//           "type": "gps",
//           "label": "GPS Location",
//           "name": "gpsLocation",
//           "dataType": "varchar",
//           "isRequired": true,
//           "isEnable": true,
//           "fieldLock": false,
//           "isVisible": true,
//           "readonly": false,
//           "placeholder": "GPS Location",
//           "errorMessage": "GPS Location is required",
//           "regexPattern": "",
//           "controlCss": "form-control"
//         }
//       ],
//       "children": [
//         {
//           "id": "siteConditionSection",
//           "formCode": "FIELD-CONDITION-001",
//           "title": "Site Condition",
//           "type": "section",
//           "layout": "vertical",
//           "isEnable": true,
//           "fieldLock": false,
//           "isVisible": true,
//           "readonly": false,
//           "fields": [
//             {
//               "type": "textarea",
//               "label": "Condition Notes",
//               "name": "conditionNotes",
//               "dataType": "text",
//               "isRequired": true,
//               "isEnable": true,
//               "fieldLock": false,
//               "isVisible": true,
//               "readonly": false,
//               "placeholder": "Condition Notes",
//               "errorMessage": "Condition Notes are required",
//               "regexPattern": "",
//               "controlCss": "form-control"
//             }
//           ],
//           "children": []
//         },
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
//           "fields": [
//             {
//               "type": "text",
//               "label": "Equipment Name",
//               "name": "equipmentName",
//               "dataType": "varchar",
//               "isRequired": true,
//               "isEnable": true,
//               "fieldLock": false,
//               "isVisible": true,
//               "readonly": false,
//               "placeholder": "Equipment Name",
//               "errorMessage": "Equipment Name is required",
//               "regexPattern": "",
//               "controlCss": "form-control"
//             }
//           ],
//           "children": [
//             {
//               "id": "equipmentMaintenanceSection",
//               "formCode": "FIELD-MAINT-001",
//               "title": "Maintenance Schedule",
//               "type": "section",
//               "layout": "vertical",
//               "isEnable": true,
//               "fieldLock": false,
//               "isVisible": true,
//               "readonly": false,
//               "fields": [
//                 {
//                   "type": "date",
//                   "label": "Last Maintenance Date",
//                   "name": "lastMaintenanceDate",
//                   "dataType": "date",
//                   "isRequired": true,
//                   "isEnable": true,
//                   "fieldLock": false,
//                   "isVisible": true,
//                   "readonly": false,
//                   "placeholder": "Last Maintenance Date",
//                   "errorMessage": "Last Maintenance Date is required",
//                   "regexPattern": "",
//                   "controlCss": "form-control"
//                 }
//               ],
//               "children": []
//             },
//             {
//               "id": "equipmentUsageSection",
//               "formCode": "FIELD-USAGE-001",
//               "title": "Usage Statistics",
//               "type": "section",
//               "layout": "vertical",
//               "isEnable": true,
//               "fieldLock": false,
//               "isVisible": true,
//               "readonly": false,
//               "fields": [
//                 {
//                   "type": "number",
//                   "label": "Running Hours",
//                   "name": "runningHours",
//                   "dataType": "integer",
//                   "isRequired": true,
//                   "isEnable": true,
//                   "fieldLock": false,
//                   "isVisible": true,
//                   "readonly": false,
//                   "placeholder": "Running Hours",
//                   "errorMessage": "Running Hours are required",
//                   "regexPattern": "",
//                   "controlCss": "form-control"
//                 }
//               ],
//               "children": [
//                 {
//                   "id": "repairHistorySection",
//                   "formCode": "FIELD-REPAIR-001",
//                   "title": "Repair History",
//                   "type": "repeatable-section",
//                   "layout": "vertical",
//                   "minItems": 1,
//                   "isEnable": true,
//                   "fieldLock": false,
//                   "isVisible": true,
//                   "readonly": false,
//                   "fields": [
//                     {
//                       "type": "date",
//                       "label": "Repair Date",
//                       "name": "repairDate",
//                       "dataType": "date",
//                       "isRequired": true,
//                       "isEnable": true,
//                       "fieldLock": false,
//                       "isVisible": true,
//                       "readonly": false,
//                       "placeholder": "Repair Date",
//                       "errorMessage": "Repair Date is required",
//                       "regexPattern": "",
//                       "controlCss": "form-control"
//                     },
//                     {
//                       "type": "textarea",
//                       "label": "Repair Description",
//                       "name": "repairDescription",
//                       "dataType": "text",
//                       "isRequired": true,
//                       "isEnable": true,
//                       "fieldLock": false,
//                       "isVisible": true,
//                       "readonly": false,
//                       "placeholder": "Repair Description",
//                       "errorMessage": "Repair Description is required",
//                       "regexPattern": "",
//                       "controlCss": "form-control"
//                     }
//                   ],
//                   "children": []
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
//       "fields": [
//         {
//           "type": "signature",
//           "label": "Customer Signature",
//           "name": "customerSignature",
//           "dataType": "varchar",
//           "isRequired": true,
//           "isEnable": true,
//           "fieldLock": false,
//           "isVisible": true,
//           "readonly": false,
//           "placeholder": "Customer Signature",
//           "errorMessage": "Customer Signature is required",
//           "regexPattern": "",
//           "controlCss": "form-control"
//         }
//       ],
//       "children": [
//         {
//           "id": "feedbackSection",
//           "formCode": "FIELD-FEEDBACK-001",
//           "title": "Customer Feedback",
//           "type": "section",
//           "layout": "vertical",
//           "isEnable": true,
//           "fieldLock": false,
//           "isVisible": true,
//           "readonly": false,
//           "fields": [
//             {
//               "type": "textarea",
//               "label": "Feedback Comments",
//               "name": "feedbackComments",
//               "dataType": "text",
//               "isRequired": true,
//               "isEnable": true,
//               "fieldLock": false,
//               "isVisible": true,
//               "readonly": false,
//               "placeholder": "Feedback Comments",
//               "errorMessage": "Feedback Comments are required",
//               "regexPattern": "",
//               "controlCss": "form-control"
//             }
//           ],
//           "children": []
//         },
//         {
//           "id": "closureSection",
//           "formCode": "FIELD-CLOSE-001",
//           "title": "Job Closure",
//           "type": "section",
//           "layout": "vertical",
//           "isEnable": true,
//           "fieldLock": false,
//           "isVisible": true,
//           "readonly": false,
//           "fields": [
//             {
//               "type": "checkbox",
//               "label": "Job Closed",
//               "name": "jobClosed",
//               "dataType": "boolean",
//               "isRequired": true,
//               "isEnable": true,
//               "fieldLock": false,
//               "isVisible": true,
//               "readonly": false,
//               "placeholder": "Job Closed",
//               "errorMessage": "Job Closure confirmation is required",
//               "regexPattern": "",
//               "controlCss": "form-control"
//             }
//           ],
//           "children": [
//             {
//               "id": "invoiceSection",
//               "formCode": "FIELD-INVOICE-001",
//               "title": "Invoice Details",
//               "type": "section",
//               "layout": "vertical",
//               "isEnable": true,
//               "fieldLock": false,
//               "isVisible": true,
//               "readonly": false,
//               "fields": [
//                 {
//                   "type": "number",
//                   "label": "Invoice Amount",
//                   "name": "invoiceAmount",
//                   "dataType": "decimal",
//                   "isRequired": true,
//                   "isEnable": true,
//                   "fieldLock": false,
//                   "isVisible": true,
//                   "readonly": false,
//                   "placeholder": "Invoice Amount",
//                   "errorMessage": "Invoice Amount is required",
//                   "regexPattern": "",
//                   "controlCss": "form-control"
//                 },
//                 {
//                   "type": "date",
//                   "label": "Invoice Date",
//                   "name": "invoiceDate",
//                   "dataType": "date",
//                   "isRequired": true,
//                   "isEnable": true,
//                   "fieldLock": false,
//                   "isVisible": true,
//                   "readonly": false,
//                   "placeholder": "Invoice Date",
//                   "errorMessage": "Invoice Date is required",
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
