export const employeeFormSchema = 

{
    "id": "9c8a0d1c-3a0b-4c8e-9a0c-1c0a8d9b7f01",
    "formCode": "EMP-REG-001",
    "title": "Employee Registration",
    "type": "section",
    "layout": "vertical",
    "fields": [
        {
            "id": "c1c8f0c4-8f84-4f16-ae63-29d2c0d6c01b",
            "type": "text",
            "label": "Employee Name",
            "name": "employeeName",
            "isRequired": true,
            "isEnable": true,
            "isVisible": true,
            "readonly": false,
            "regexPattern": "^[A-Za-z ]+$",
            "controlCss": "form-control",
            "errorMessage": "Employee Name is required and should only contain letters and spaces"
        },
        {
            "id": "9d0fef7c-4209-4c9a-92c1-0e9f3d7a9f21",
            "type": "email",
            "label": "Email",
            "name": "email",
            "isRequired": true,
            "isEnable": true,
            "isVisible": true,
            "readonly": false,
            "regexPattern": "",
            "controlCss": "form-control",
            "errorMessage": "Valid email is required"
        },
        {
            "id": "9f8e06b2-40c8-4a59-b9b6-6c2b14cdb6c2",
            "type": "tel",
            "label": "Mobile Number",
            "name": "mobile",
            "isRequired": true,
            "isEnable": true,
            "isVisible": true,
            "readonly": false,
            "regexPattern": "^[0-9]{10}$",
            "controlCss": "form-control",
            "errorMessage": "Mobile number is required and should be 10 digits"
        }
    ],
    "children": [
        {
            "id": "ab89b0c7-1c8a-4a9e-b2c0-3d6f5f9a9b91",
            "title": "Address Details",
            "type": "section",
            "fields": [
                {
                    "id": "e0a9e2d6-88d5-44f2-a01d-8b5e93e2c7f0",
                    "type": "textarea",
                    "label": "Address",
                    "name": "address",
                    "isRequired": false,
                    "isEnable": true,
                    "isVisible": true,
                    "readonly": false,
                    "regexPattern": "",
                    "controlCss": "form-control",
                    "errorMessage": ""
                }
            ]
        }
    ]
}