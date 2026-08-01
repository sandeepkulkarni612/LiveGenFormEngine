// export const employeeFormSchema = 
// {
//   "fields": [
//     {
//       "name": "jobid",
//       "type": "hidden",
//       "label": "Job ID",
//       "dataType": "varchar",
//       "isEnable": true,
//       "fieldLock": false,
//       "isVisible": true,
//       "controlCss": "form-control",
//       "isRequired": true,
//       "placeholder": "Job ID",
//       "errorMessage": "Job ID is required",
//       "regexPattern": ""
//     },
//     {
//       "name": "servicedate",
//       "type": "date",
//       "label": "Service Date",
//       "dataType": "date",
//       "isEnable": true,
//       "fieldLock": false,
//       "isVisible": true,
//       "controlCss": "form-control",
//       "isRequired": true,
//       "placeholder": "Service Date",
//       "errorMessage": "Service Date is required",
//       "regexPattern": ""
//     },
//     {
//       "name": "starttime",
//       "type": "time",
//       "label": "Start Time",
//       "dataType": "timestamp",
//       "isEnable": true,
//       "fieldLock": false,
//       "isVisible": true,
//       "controlCss": "form-control",
//       "isRequired": true,
//       "placeholder": "Start Time",
//       "errorMessage": "Start Time is required",
//       "regexPattern": ""
//     },
//     {
//       "name": "endtime",
//       "type": "time",
//       "label": "End Time",
//       "dataType": "timestamp",
//       "isEnable": true,
//       "fieldLock": false,
//       "isVisible": true,
//       "controlCss": "form-control",
//       "isRequired": true,
//       "placeholder": "End Time",
//       "errorMessage": "End Time is required",
//       "regexPattern": ""
//     },
//     {
//       "name": "priority",
//       "type": "select",
//       "label": "Priority",
//       "dataType": "varchar",
//       "isEnable": true,
//       "fieldLock": false,
//       "isVisible": true,
//       "controlCss": "form-control",
//       "isRequired": true,
//       "optionItems": [
//         {
//           "text": "low",
//           "value": "low"
//         },
//         {
//           "text": "medium",
//           "value": "medium"
//         },
//         {
//           "text": "high",
//           "value": "high"
//         },
//         {
//           "text": "critical",
//           "value": "critical"
//         }
//       ],
//       "placeholder": "Priority",
//       "errorMessage": "Priority is required",
//       "regexPattern": ""
//     },
//     {
//       "name": "customersection",
//       "type": "section",
//       "label": "Customer Details",
//       "fields": [
//         {
//           "name": "customername",
//           "type": "text",
//           "label": "Customer Name",
//           "dataType": "varchar",
//           "isEnable": true,
//           "fieldLock": false,
//           "isVisible": true,
//           "controlCss": "form-control",
//           "isRequired": true,
//           "placeholder": "Customer Name",
//           "errorMessage": "Customer Name is required",
//           "regexPattern": ""
//         },
//         {
//           "name": "customeremail",
//           "type": "email",
//           "label": "Customer Email",
//           "dataType": "varchar",
//           "isEnable": true,
//           "fieldLock": false,
//           "isVisible": true,
//           "controlCss": "form-control",
//           "isRequired": true,
//           "placeholder": "Customer Email",
//           "errorMessage": "Customer Email is required",
//           "regexPattern": ""
//         },
//         {
//           "name": "customerreferencesection",
//           "type": "repeater",
//           "label": "Customer References",
//           "fields": [
//             {
//               "name": "referencename",
//               "type": "text",
//               "label": "Reference Name",
//               "dataType": "varchar",
//               "isEnable": true,
//               "fieldLock": false,
//               "isVisible": true,
//               "controlCss": "form-control",
//               "isRequired": true,
//               "placeholder": "Reference Name",
//               "errorMessage": "Reference Name is required",
//               "regexPattern": ""
//             }
//           ],
//           "dataType": "jsonb",
//           "isEnable": true,
//           "fieldLock": false,
//           "isVisible": true,
//           "controlCss": "form-control",
//           "isRequired": false,
//           "placeholder": "Customer References",
//           "errorMessage": "Customer References is required",
//           "regexPattern": ""
//         },
//         {
//           "name": "customerassetsection",
//           "type": "section",
//           "label": "Customer Assets",
//           "fields": [
//             {
//               "name": "assetid",
//               "type": "text",
//               "label": "Asset ID",
//               "dataType": "varchar",
//               "isEnable": true,
//               "fieldLock": false,
//               "isVisible": true,
//               "controlCss": "form-control",
//               "isRequired": true,
//               "placeholder": "Asset ID",
//               "errorMessage": "Asset ID is required",
//               "regexPattern": ""
//             },
//             {
//               "name": "warrantysection",
//               "type": "section",
//               "label": "Warranty Details",
//               "fields": [
//                 {
//                   "name": "underwarranty",
//                   "type": "checkbox",
//                   "label": "Under Warranty",
//                   "dataType": "boolean",
//                   "isEnable": true,
//                   "fieldLock": false,
//                   "isVisible": true,
//                   "controlCss": "form-control",
//                   "isRequired": true,
//                   "placeholder": "Under Warranty",
//                   "errorMessage": "Warranty status is required",
//                   "regexPattern": ""
//                 }
//               ],
//               "dataType": "jsonb",
//               "isEnable": true,
//               "fieldLock": false,
//               "isVisible": true,
//               "controlCss": "form-control",
//               "isRequired": false,
//               "placeholder": "Warranty Details",
//               "errorMessage": "Warranty Details is required",
//               "regexPattern": ""
//             }
//           ],
//           "dataType": "jsonb",
//           "isEnable": true,
//           "fieldLock": false,
//           "isVisible": true,
//           "controlCss": "form-control",
//           "isRequired": false,
//           "placeholder": "Customer Assets",
//           "errorMessage": "Customer Assets is required",
//           "regexPattern": ""
//         }
//       ],
//       "dataType": "jsonb",
//       "isEnable": true,
//       "fieldLock": false,
//       "isVisible": true,
//       "controlCss": "form-control",
//       "isRequired": false,
//       "placeholder": "Customer Details",
//       "errorMessage": "Customer Details is required",
//       "regexPattern": ""
//     },
//     {
//       "name": "inspectionsection",
//       "type": "section",
//       "label": "Site Inspection",
//       "fields": [
//         {
//           "name": "gpslocation",
//           "type": "gps",
//           "label": "GPS Location",
//           "dataType": "jsonb",
//           "isEnable": true,
//           "fieldLock": false,
//           "isVisible": true,
//           "controlCss": "form-control",
//           "isRequired": true,
//           "placeholder": "GPS Location",
//           "errorMessage": "GPS Location is required",
//           "regexPattern": ""
//         },
//         {
//           "name": "siteconditionsection",
//           "type": "section",
//           "label": "Site Condition",
//           "fields": [
//             {
//               "name": "conditionnotes",
//               "type": "textarea",
//               "label": "Condition Notes",
//               "dataType": "text",
//               "isEnable": true,
//               "fieldLock": false,
//               "isVisible": true,
//               "controlCss": "form-control",
//               "isRequired": true,
//               "placeholder": "Condition Notes",
//               "errorMessage": "Condition Notes are required",
//               "regexPattern": ""
//             }
//           ],
//           "dataType": "jsonb",
//           "isEnable": true,
//           "fieldLock": false,
//           "isVisible": true,
//           "controlCss": "form-control",
//           "isRequired": false,
//           "placeholder": "Site Condition",
//           "errorMessage": "Site Condition is required",
//           "regexPattern": ""
//         },
//         {
//           "name": "equipmentsection",
//           "type": "repeater",
//           "label": "Equipment List",
//           "fields": [
//             {
//               "name": "equipmentname",
//               "type": "text",
//               "label": "Equipment Name",
//               "dataType": "varchar",
//               "isEnable": true,
//               "fieldLock": false,
//               "isVisible": true,
//               "controlCss": "form-control",
//               "isRequired": true,
//               "placeholder": "Equipment Name",
//               "errorMessage": "Equipment Name is required",
//               "regexPattern": ""
//             },
//             {
//               "name": "equipmentmaintenancesection",
//               "type": "section",
//               "label": "Maintenance Schedule",
//               "fields": [
//                 {
//                   "name": "lastmaintenancedate",
//                   "type": "date",
//                   "label": "Last Maintenance Date",
//                   "dataType": "date",
//                   "isEnable": true,
//                   "fieldLock": false,
//                   "isVisible": true,
//                   "controlCss": "form-control",
//                   "isRequired": true,
//                   "placeholder": "Last Maintenance Date",
//                   "errorMessage": "Last Maintenance Date is required",
//                   "regexPattern": ""
//                 }
//               ],
//               "dataType": "jsonb",
//               "isEnable": true,
//               "fieldLock": false,
//               "isVisible": true,
//               "controlCss": "form-control",
//               "isRequired": false,
//               "placeholder": "Maintenance Schedule",
//               "errorMessage": "Maintenance Schedule is required",
//               "regexPattern": ""
//             },
//             {
//               "name": "equipmentusagesection",
//               "type": "section",
//               "label": "Usage Statistics",
//               "fields": [
//                 {
//                   "name": "runninghours",
//                   "type": "number",
//                   "label": "Running Hours",
//                   "dataType": "integer",
//                   "isEnable": true,
//                   "fieldLock": false,
//                   "isVisible": true,
//                   "controlCss": "form-control",
//                   "isRequired": true,
//                   "placeholder": "Running Hours",
//                   "errorMessage": "Running Hours are required",
//                   "regexPattern": ""
//                 },
//                 {
//                   "name": "repairhistorysection",
//                   "type": "repeater",
//                   "label": "Repair History",
//                   "fields": [
//                     {
//                       "name": "repairdate",
//                       "type": "date",
//                       "label": "Repair Date",
//                       "dataType": "date",
//                       "isEnable": true,
//                       "fieldLock": false,
//                       "isVisible": true,
//                       "controlCss": "form-control",
//                       "isRequired": true,
//                       "placeholder": "Repair Date",
//                       "errorMessage": "Repair Date is required",
//                       "regexPattern": ""
//                     },
//                     {
//                       "name": "repairdescription",
//                       "type": "textarea",
//                       "label": "Repair Description",
//                       "dataType": "text",
//                       "isEnable": true,
//                       "fieldLock": false,
//                       "isVisible": true,
//                       "controlCss": "form-control",
//                       "isRequired": true,
//                       "placeholder": "Repair Description",
//                       "errorMessage": "Repair Description is required",
//                       "regexPattern": ""
//                     }
//                   ],
//                   "dataType": "jsonb",
//                   "isEnable": true,
//                   "fieldLock": false,
//                   "isVisible": true,
//                   "controlCss": "form-control",
//                   "isRequired": false,
//                   "placeholder": "Repair History",
//                   "errorMessage": "Repair History is required",
//                   "regexPattern": ""
//                 }
//               ],
//               "dataType": "jsonb",
//               "isEnable": true,
//               "fieldLock": false,
//               "isVisible": true,
//               "controlCss": "form-control",
//               "isRequired": false,
//               "placeholder": "Usage Statistics",
//               "errorMessage": "Usage Statistics is required",
//               "regexPattern": ""
//             }
//           ],
//           "dataType": "jsonb",
//           "isEnable": true,
//           "fieldLock": false,
//           "isVisible": true,
//           "controlCss": "form-control",
//           "isRequired": false,
//           "placeholder": "Equipment List",
//           "errorMessage": "Equipment List is required",
//           "regexPattern": ""
//         }
//       ],
//       "dataType": "jsonb",
//       "isEnable": true,
//       "fieldLock": false,
//       "isVisible": true,
//       "controlCss": "form-control",
//       "isRequired": false,
//       "placeholder": "Site Inspection",
//       "errorMessage": "Site Inspection is required",
//       "regexPattern": ""
//     },
//     {
//       "name": "approvalsection",
//       "type": "section",
//       "label": "Customer Approval",
//       "fields": [
//         {
//           "name": "customersignature",
//           "type": "signature",
//           "label": "Customer Signature",
//           "dataType": "varchar",
//           "isEnable": true,
//           "fieldLock": false,
//           "isVisible": true,
//           "controlCss": "form-control",
//           "isRequired": true,
//           "placeholder": "Customer Signature",
//           "errorMessage": "Customer Signature is required",
//           "regexPattern": ""
//         },
//         {
//           "name": "feedbacksection",
//           "type": "section",
//           "label": "Customer Feedback",
//           "fields": [
//             {
//               "name": "feedbackcomments",
//               "type": "textarea",
//               "label": "Feedback Comments",
//               "dataType": "text",
//               "isEnable": true,
//               "fieldLock": false,
//               "isVisible": true,
//               "controlCss": "form-control",
//               "isRequired": true,
//               "placeholder": "Feedback Comments",
//               "errorMessage": "Feedback Comments are required",
//               "regexPattern": ""
//             }
//           ],
//           "dataType": "jsonb",
//           "isEnable": true,
//           "fieldLock": false,
//           "isVisible": true,
//           "controlCss": "form-control",
//           "isRequired": false,
//           "placeholder": "Customer Feedback",
//           "errorMessage": "Customer Feedback is required",
//           "regexPattern": ""
//         },
//         {
//           "name": "closuresection",
//           "type": "section",
//           "label": "Job Closure",
//           "fields": [
//             {
//               "name": "jobclosed",
//               "type": "checkbox",
//               "label": "Job Closed",
//               "dataType": "boolean",
//               "isEnable": true,
//               "fieldLock": false,
//               "isVisible": true,
//               "controlCss": "form-control",
//               "isRequired": true,
//               "placeholder": "Job Closed",
//               "errorMessage": "Job Closure confirmation is required",
//               "regexPattern": ""
//             },
//             {
//               "name": "invoicesection",
//               "type": "section",
//               "label": "Invoice Details",
//               "fields": [
//                 {
//                   "name": "invoiceamount",
//                   "type": "number",
//                   "label": "Invoice Amount",
//                   "dataType": "integer",
//                   "isEnable": true,
//                   "fieldLock": false,
//                   "isVisible": true,
//                   "controlCss": "form-control",
//                   "isRequired": true,
//                   "placeholder": "Invoice Amount",
//                   "errorMessage": "Invoice Amount is required",
//                   "regexPattern": ""
//                 },
//                 {
//                   "name": "invoicedate",
//                   "type": "date",
//                   "label": "Invoice Date",
//                   "dataType": "date",
//                   "isEnable": true,
//                   "fieldLock": false,
//                   "isVisible": true,
//                   "controlCss": "form-control",
//                   "isRequired": true,
//                   "placeholder": "Invoice Date",
//                   "errorMessage": "Invoice Date is required",
//                   "regexPattern": ""
//                 }
//               ],
//               "dataType": "jsonb",
//               "isEnable": true,
//               "fieldLock": false,
//               "isVisible": true,
//               "controlCss": "form-control",
//               "isRequired": false,
//               "placeholder": "Invoice Details",
//               "errorMessage": "Invoice Details is required",
//               "regexPattern": ""
//             }
//           ],
//           "dataType": "jsonb",
//           "isEnable": true,
//           "fieldLock": false,
//           "isVisible": true,
//           "controlCss": "form-control",
//           "isRequired": false,
//           "placeholder": "Job Closure",
//           "errorMessage": "Job Closure is required",
//           "regexPattern": ""
//         }
//       ],
//       "dataType": "jsonb",
//       "isEnable": true,
//       "fieldLock": false,
//       "isVisible": true,
//       "controlCss": "form-control",
//       "isRequired": false,
//       "placeholder": "Customer Approval",
//       "errorMessage": "Customer Approval is required",
//       "regexPattern": ""
//     },
//     {
//       "name": "email_1779436641763",
//       "type": "email",
//       "label": "Customer Email",
//       "dataType": "varchar",
//       "isEnable": true,
//       "fieldLock": false,
//       "isVisible": true,
//       "controlCss": "form-control",
//       "isRequired": false,
//       "placeholder": "Customer Email",
//       "errorMessage": "Customer Email is required",
//       "regexPattern": ""
//     },
//     {
//       "name": "email_1779436722342",
//       "type": "email",
//       "label": "Email",
//       "dataType": "varchar",
//       "isEnable": true,
//       "fieldLock": true,
//       "isVisible": true,
//       "controlCss": "form-control",
//       "isRequired": false,
//       "placeholder": "Email",
//       "errorMessage": "Email is required",
//       "regexPattern": ""
//     }
//   ]
// }