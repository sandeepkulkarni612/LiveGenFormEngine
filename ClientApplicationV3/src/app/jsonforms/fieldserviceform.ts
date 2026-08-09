// export const fieldServiceFormSchema =
// {

//   "id": "serviceJob",
//   "formCode": "FIELD-SVC-001",
//   "title": "Field Service Job",
//   "type": "section",
//   "layout": "vertical",
//   "fields": [
//     { "type": "hidden", "name": "jobId", "value": "", "isRequired": true, "isEnable": true, "isVisible": true, "readonly": false, "regexPattern": "", "controlCss": "form-control" },
//     { "type": "date", "label": "Service Date", "name": "serviceDate", "isRequired": true, "isEnable": true, "isVisible": true, "readonly": false, "regexPattern": "", "controlCss": "form-control" },
//     { "type": "time", "label": "Service Start Time", "name": "startTime", "isRequired": true, "isEnable": true, "isVisible": true, "readonly": false, "regexPattern": "", "controlCss": "form-control" },
//     { "type": "time", "label": "Service End Time", "name": "endTime", "isRequired": true, "isEnable": true, "isVisible": true, "readonly": false, "regexPattern": "", "controlCss": "form-control" },
//     { "type": "select", "label": "Priority", "name": "priority", "options": ["Low", "Medium", "High", "Critical"], "isRequired": true, "isEnable": true, "isVisible": true, "readonly": false, "regexPattern": "", "controlCss": "form-control" },
//     { "type": "toggle", "label": "Emergency Service", "name": "isEmergency", "isRequired": true, "isEnable": true, "isVisible": true, "readonly": false, "regexPattern": "", "controlCss": "form-control" }
//   ],
//   "children": [
//     {
//       "id": "customerSection",
//       "formCode": "FIELD-CUST-001",
//       "title": "Customer Details",
//       "type": "section",
//       "fields": [
//         { "type": "text", "label": "Customer Name", "name": "customerName", "isRequired": true, "isEnable": true, "isVisible": true, "readonly": false, "regexPattern": "", "controlCss": "form-control" },
//         { "type": "email", "label": "Email", "name": "customerEmail", "isRequired": true, "isEnable": true, "isVisible": true, "readonly": false, "regexPattern": "", "controlCss": "form-control" },
//         { "type": "tel", "label": "Contact Number", "name": "contactNumber", "isRequired": true, "isEnable": true, "isVisible": true, "readonly": false, "regexPattern": "", "controlCss": "form-control" },
//         { "type": "textarea", "label": "Address", "name": "address", "isRequired": true, "isEnable": true, "isVisible": true, "readonly": false, "regexPattern": "", "controlCss": "form-control" },
//         { "type": "password", "label": "Customer Portal Password", "name": "portalPassword", "isRequired": true, "isEnable": true, "isVisible": true, "readonly": false, "regexPattern": "", "controlCss": "form-control" },
//         { "type": "radio", "label": "Customer Type", "name": "customerType", "options": ["Residential", "Commercial"], "isRequired": true, "isEnable": true, "isVisible": true, "readonly": false, "regexPattern": "", "controlCss": "form-control" },
//         { "type": "multiselect", "label": "Preferred Contact Mode", "name": "contactMode", "options": ["Email", "Phone", "SMS"], "isRequired": true, "isEnable": true, "isVisible": true, "readonly": false, "regexPattern": "", "controlCss": "form-control" }
//       ],
//       "children": []
//     },
//     {
//       "id": "inspectionSection",
//       "formCode": "FIELD-INSP-001",
//       "title": "Site Inspection",
//       "type": "section",
//       "fields": [
//         { "type": "gps", "label": "Capture Location", "name": "gpsLocation", "isRequired": true, "isEnable": true, "isVisible": true, "readonly": false, "regexPattern": "", "controlCss": "form-control" },
//         { "type": "file", "label": "Upload Site Photos", "name": "sitePhotos", "multiple": true, "isRequired": true, "isEnable": true, "isVisible": true, "readonly": false, "regexPattern": "", "controlCss": "form-control" },
//         { "type": "range", "label": "Site Safety Rating", "name": "safetyRating", "min": 1, "max": 10, "isRequired": true, "isEnable": true, "isVisible": true, "readonly": false, "regexPattern": "", "controlCss": "form-control" }
//       ],
//       "children": [
//         {
//           "id": "equipmentSection",
//           "formCode": "FIELD-EQUIP-001",
//           "title": "Equipment List",
//           "type": "repeatable-section",
//           "minItems": 1,
//           "fields": [
//             { "type": "text", "label": "Equipment Name", "name": "equipmentName", "isRequired": true, "isEnable": true, "isVisible": true, "readonly": false, "regexPattern": "", "controlCss": "form-control" },
//             { "type": "text", "label": "Model Number", "name": "modelNumber", "isRequired": true, "isEnable": true, "isVisible": true, "readonly": false, "regexPattern": "", "controlCss": "form-control" },
//             { "type": "number", "label": "Serial Number", "name": "serialNumber", "isRequired": true, "isEnable": true, "isVisible": true, "readonly": false, "regexPattern": "", "controlCss": "form-control" },
//             { "type": "date", "label": "Installation Date", "name": "installationDate", "isRequired": true, "isEnable": true, "isVisible": true, "readonly": false, "regexPattern": "", "controlCss": "form-control" },
//             { "type": "checkbox", "label": "Under Warranty", "name": "isUnderWarranty", "isRequired": true, "isEnable": true, "isVisible": true, "readonly": false, "regexPattern": "", "controlCss": "form-control" }
//           ],
//           "children": [
//             {
//               "id": "checklistSection",
//               "formCode": "FIELD-CHECK-001",
//               "title": "Equipment Checklist",
//               "type": "section",
//               "fields": [
//                 { "type": "checkbox", "label": "Power Supply OK", "name": "powerOk", "isRequired": true, "isEnable": true, "isVisible": true, "readonly": false, "regexPattern": "", "controlCss": "form-control" },
//                 { "type": "checkbox", "label": "Wiring OK", "name": "wiringOk", "isRequired": true, "isEnable": true, "isVisible": true, "readonly": false, "regexPattern": "", "controlCss": "form-control" },
//                 { "type": "checkbox", "label": "Cooling System OK", "name": "coolingOk", "isRequired": true, "isEnable": true, "isVisible": true, "readonly": false, "regexPattern": "", "controlCss": "form-control" },
//                 { "type": "textarea", "label": "Checklist Remarks", "name": "checklistRemarks", "isRequired": true, "isEnable": true, "isVisible": true, "readonly": false, "regexPattern": "", "controlCss": "form-control" }
//               ],
//               "children": []
//             },
//             {
//               "id": "repairSection",
//               "formCode": "FIELD-REPAIR-001",
//               "title": "Repair Details",
//               "type": "conditional-section",
//               "visibleIf": { "field": "powerOk", "value": false },
//               "fields": [
//                 { "type": "textarea", "label": "Issue Description", "name": "issueDescription", "isRequired": true, "isEnable": true, "isVisible": true, "readonly": false, "regexPattern": "", "controlCss": "form-control" },
//                 { "type": "file", "label": "Upload Fault Photos", "name": "faultPhotos", "multiple": true, "isRequired": true, "isEnable": true, "isVisible": true, "readonly": false, "regexPattern": "", "controlCss": "form-control" }
//               ],
//               "children": []
//             }
//           ]
//         }
//       ]
//     },
//     {
//       "id": "workPerformedSection",
//       "formCode": "FIELD-WORK-001",
//       "title": "Work Performed",
//       "type": "section",
//       "fields": [
//         { "type": "textarea", "label": "Work Description", "name": "workDescription", "isRequired": true, "isEnable": true, "isVisible": true, "readonly": false, "regexPattern": "", "controlCss": "form-control" }
//       ],
//       "children": [
//         {
//           "id": "materialsSection",
//           "formCode": "FIELD-MAT-001",
//           "title": "Materials Used",
//           "type": "repeatable-section",
//           "fields": [
//             { "type": "text", "label": "Material Name", "name": "materialName", "isRequired": true, "isEnable": true, "isVisible": true, "readonly": false, "regexPattern": "", "controlCss": "form-control" },
//             { "type": "number", "label": "Quantity", "name": "quantity", "isRequired": true, "isEnable": true, "isVisible": true, "readonly": false, "regexPattern": "", "controlCss": "form-control" },
//             { "type": "number", "label": "Unit Price", "name": "unitPrice", "isRequired": true, "isEnable": true, "isVisible": true, "readonly": false, "regexPattern": "", "controlCss": "form-control" }
//           ],
//           "children": []
//         },
//         {
//           "id": "laborSection",
//           "formCode": "FIELD-LABOR-001",
//           "title": "Labor Entries",
//           "type": "repeatable-section",
//           "fields": [
//             { "type": "text", "label": "Technician Name", "name": "technicianName", "isRequired": true, "isEnable": true, "isVisible": true, "readonly": false, "regexPattern": "", "controlCss": "form-control" },
//             { "type": "number", "label": "Hours Worked", "name": "hoursWorked", "isRequired": true, "isEnable": true, "isVisible": true, "readonly": false, "regexPattern": "", "controlCss": "form-control" },
//             { "type": "number", "label": "Hourly Rate", "name": "hourlyRate", "isRequired": true, "isEnable": true, "isVisible": true, "readonly": false, "regexPattern": "", "controlCss": "form-control" }
//           ],
//           "children": []
//         }
//       ]
//     },
//     {
//       "id": "approvalSection",
//       "formCode": "FIELD-APPR-001",
//       "title": "Customer Approval",
//       "type": "section",
//       "fields": [
//         { "type": "signature", "label": "Customer Signature", "name": "customerSignature", "isRequired": true, "isEnable": true, "isVisible": true, "readonly": false, "regexPattern": "", "controlCss": "form-control" },
//         { "type": "checkbox", "label": "I confirm work is completed", "name": "isConfirmed", "isRequired": true, "isEnable": true, "isVisible": true, "readonly": false, "regexPattern": "", "controlCss": "form-control" }
//       ],
//       "children": []
//     }
//   ]
// }