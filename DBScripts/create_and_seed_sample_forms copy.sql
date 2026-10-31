-- Creates and seeds the shared sample-form catalog in the livegen schema.
-- Safe to rerun: matching form codes are updated with the current sample metadata and schema.
BEGIN;

CREATE SCHEMA IF NOT EXISTS livegen;

CREATE TABLE IF NOT EXISTS livegen.sample_forms
(
    form_code   VARCHAR(100) PRIMARY KEY,
    name        VARCHAR(200) NOT NULL,
    description TEXT NOT NULL,
    icon        VARCHAR(80) NOT NULL,
    schema_json JSONB NOT NULL,
    sort_order  INTEGER NOT NULL,
    is_active   BOOLEAN NOT NULL DEFAULT TRUE,
    created_at  TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at  TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS sample_forms_active_sort_idx
    ON livegen.sample_forms (sort_order, name) WHERE is_active = TRUE;

INSERT INTO livegen.sample_forms (form_code, name, description, icon, schema_json, sort_order)
VALUES
    ('field-service-work-order', 'Field Service Work Order', 'Customer details, site inspection, equipment, service timing, and job closure.', 'build', $sample_json${
  "fields": [
    {
      "name": "jobid",
      "type": "hidden",
      "label": "Job ID",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Job ID",
      "errorMessage": "Job ID is required",
      "regexPattern": ""
    },
    {
      "name": "servicedate",
      "type": "date",
      "label": "Service Date",
      "dataType": "date",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Service Date",
      "errorMessage": "Service Date is required",
      "regexPattern": ""
    },
    {
      "name": "starttime",
      "type": "time",
      "label": "Start Time",
      "dataType": "timestamp",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Start Time",
      "errorMessage": "Start Time is required",
      "regexPattern": ""
    },
    {
      "name": "endtime",
      "type": "time",
      "label": "End Time",
      "dataType": "timestamp",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "End Time",
      "errorMessage": "End Time is required",
      "regexPattern": ""
    },
    {
      "name": "priority",
      "type": "select",
      "label": "Priority",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "optionItems": [
        {
          "text": "low",
          "value": "low"
        },
        {
          "text": "medium",
          "value": "medium"
        },
        {
          "text": "high",
          "value": "high"
        },
        {
          "text": "critical",
          "value": "critical"
        }
      ],
      "placeholder": "Priority",
      "errorMessage": "Priority is required",
      "regexPattern": ""
    },
    {
      "name": "customersection",
      "type": "section",
      "label": "Customer Details",
      "fields": [
        {
          "name": "customername",
          "type": "text",
          "label": "Customer Name",
          "dataType": "varchar",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": true,
          "placeholder": "Customer Name",
          "errorMessage": "Customer Name is required",
          "regexPattern": ""
        },
        {
          "name": "customeremail",
          "type": "email",
          "label": "Customer Email",
          "dataType": "varchar",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": true,
          "placeholder": "Customer Email",
          "errorMessage": "Customer Email is required",
          "regexPattern": ""
        },
        {
          "name": "customerreferencesection",
          "type": "repeater",
          "label": "Customer References",
          "fields": [
            {
              "name": "referencename",
              "type": "text",
              "label": "Reference Name",
              "dataType": "varchar",
              "isEnable": true,
              "fieldLock": false,
              "isVisible": true,
              "controlCss": "form-control",
              "isRequired": true,
              "placeholder": "Reference Name",
              "errorMessage": "Reference Name is required",
              "regexPattern": ""
            }
          ],
          "dataType": "jsonb",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": false,
          "placeholder": "Customer References",
          "errorMessage": "Customer References is required",
          "regexPattern": ""
        },
        {
          "name": "customerassetsection",
          "type": "section",
          "label": "Customer Assets",
          "fields": [
            {
              "name": "assetid",
              "type": "text",
              "label": "Asset ID",
              "dataType": "varchar",
              "isEnable": true,
              "fieldLock": false,
              "isVisible": true,
              "controlCss": "form-control",
              "isRequired": true,
              "placeholder": "Asset ID",
              "errorMessage": "Asset ID is required",
              "regexPattern": ""
            },
            {
              "name": "warrantysection",
              "type": "section",
              "label": "Warranty Details",
              "fields": [
                {
                  "name": "underwarranty",
                  "type": "checkbox",
                  "label": "Under Warranty",
                  "dataType": "boolean",
                  "isEnable": true,
                  "fieldLock": false,
                  "isVisible": true,
                  "controlCss": "form-control",
                  "isRequired": true,
                  "placeholder": "Under Warranty",
                  "errorMessage": "Warranty status is required",
                  "regexPattern": ""
                }
              ],
              "dataType": "jsonb",
              "isEnable": true,
              "fieldLock": false,
              "isVisible": true,
              "controlCss": "form-control",
              "isRequired": false,
              "placeholder": "Warranty Details",
              "errorMessage": "Warranty Details is required",
              "regexPattern": ""
            }
          ],
          "dataType": "jsonb",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": false,
          "placeholder": "Customer Assets",
          "errorMessage": "Customer Assets is required",
          "regexPattern": ""
        }
      ],
      "dataType": "jsonb",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": false,
      "placeholder": "Customer Details",
      "errorMessage": "Customer Details is required",
      "regexPattern": ""
    },
    {
      "name": "inspectionsection",
      "type": "section",
      "label": "Site Inspection",
      "fields": [
        {
          "name": "gpslocation",
          "type": "gps",
          "label": "GPS Location",
          "dataType": "jsonb",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": true,
          "placeholder": "GPS Location",
          "errorMessage": "GPS Location is required",
          "regexPattern": ""
        },
        {
          "name": "siteconditionsection",
          "type": "section",
          "label": "Site Condition",
          "fields": [
            {
              "name": "conditionnotes",
              "type": "textarea",
              "label": "Condition Notes",
              "dataType": "text",
              "isEnable": true,
              "fieldLock": false,
              "isVisible": true,
              "controlCss": "form-control",
              "isRequired": true,
              "placeholder": "Condition Notes",
              "errorMessage": "Condition Notes are required",
              "regexPattern": ""
            }
          ],
          "dataType": "jsonb",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": false,
          "placeholder": "Site Condition",
          "errorMessage": "Site Condition is required",
          "regexPattern": ""
        },
        {
          "name": "equipmentsection",
          "type": "section",
          "label": "Equipment List",
          "fields": [
            {
              "name": "equipmentname",
              "type": "text",
              "label": "Equipment Name",
              "dataType": "varchar",
              "isEnable": true,
              "fieldLock": false,
              "isVisible": true,
              "controlCss": "form-control",
              "isRequired": true,
              "placeholder": "Equipment Name",
              "errorMessage": "Equipment Name is required",
              "regexPattern": ""
            },
            {
              "name": "equipmentmaintenancesection",
              "type": "section",
              "label": "Maintenance Schedule",
              "fields": [
                {
                  "name": "lastmaintenancedate",
                  "type": "date",
                  "label": "Last Maintenance Date",
                  "dataType": "date",
                  "isEnable": true,
                  "fieldLock": false,
                  "isVisible": true,
                  "controlCss": "form-control",
                  "isRequired": true,
                  "placeholder": "Last Maintenance Date",
                  "errorMessage": "Last Maintenance Date is required",
                  "regexPattern": ""
                }
              ],
              "dataType": "jsonb",
              "isEnable": true,
              "fieldLock": false,
              "isVisible": true,
              "controlCss": "form-control",
              "isRequired": false,
              "placeholder": "Maintenance Schedule",
              "errorMessage": "Maintenance Schedule is required",
              "regexPattern": ""
            },
            {
              "name": "equipmentusagesection",
              "type": "section",
              "label": "Usage Statistics",
              "fields": [
                {
                  "name": "runninghours",
                  "type": "number",
                  "label": "Running Hours",
                  "dataType": "integer",
                  "isEnable": true,
                  "fieldLock": false,
                  "isVisible": true,
                  "controlCss": "form-control",
                  "isRequired": true,
                  "placeholder": "Running Hours",
                  "errorMessage": "Running Hours are required",
                  "regexPattern": ""
                },
                {
                  "name": "repairhistorysection",
                  "type": "section",
                  "label": "Repair History",
                  "fields": [
                    {
                      "name": "repairdate",
                      "type": "date",
                      "label": "Repair Date",
                      "dataType": "date",
                      "isEnable": true,
                      "fieldLock": false,
                      "isVisible": true,
                      "controlCss": "form-control",
                      "isRequired": true,
                      "placeholder": "Repair Date",
                      "errorMessage": "Repair Date is required",
                      "regexPattern": ""
                    },
                    {
                      "name": "repairdescription",
                      "type": "textarea",
                      "label": "Repair Description",
                      "dataType": "text",
                      "isEnable": true,
                      "fieldLock": false,
                      "isVisible": true,
                      "controlCss": "form-control",
                      "isRequired": true,
                      "placeholder": "Repair Description",
                      "errorMessage": "Repair Description is required",
                      "regexPattern": ""
                    }
                  ],
                  "dataType": "jsonb",
                  "isEnable": true,
                  "fieldLock": false,
                  "isVisible": true,
                  "controlCss": "form-control",
                  "isRequired": false,
                  "placeholder": "Repair History",
                  "errorMessage": "Repair History is required",
                  "regexPattern": ""
                }
              ],
              "dataType": "jsonb",
              "isEnable": true,
              "fieldLock": false,
              "isVisible": true,
              "controlCss": "form-control",
              "isRequired": false,
              "placeholder": "Usage Statistics",
              "errorMessage": "Usage Statistics is required",
              "regexPattern": ""
            }
          ],
          "dataType": "jsonb",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": false,
          "placeholder": "Equipment List",
          "errorMessage": "Equipment List is required",
          "regexPattern": ""
        }
      ],
      "dataType": "jsonb",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": false,
      "placeholder": "Site Inspection",
      "errorMessage": "Site Inspection is required",
      "regexPattern": ""
    },
    {
      "name": "approvalsection",
      "type": "section",
      "label": "Customer Approval",
      "fields": [
        {
          "name": "customersignature",
          "type": "signature",
          "label": "Customer Signature",
          "dataType": "varchar",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": true,
          "placeholder": "Customer Signature",
          "errorMessage": "Customer Signature is required",
          "regexPattern": ""
        },
        {
          "name": "feedbacksection",
          "type": "section",
          "label": "Customer Feedback",
          "fields": [
            {
              "name": "feedbackcomments",
              "type": "textarea",
              "label": "Feedback Comments",
              "dataType": "text",
              "isEnable": true,
              "fieldLock": false,
              "isVisible": true,
              "controlCss": "form-control",
              "isRequired": true,
              "placeholder": "Feedback Comments",
              "errorMessage": "Feedback Comments are required",
              "regexPattern": ""
            }
          ],
          "dataType": "jsonb",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": false,
          "placeholder": "Customer Feedback",
          "errorMessage": "Customer Feedback is required",
          "regexPattern": ""
        },
        {
          "name": "closuresection",
          "type": "section",
          "label": "Job Closure",
          "fields": [
            {
              "name": "jobclosed",
              "type": "checkbox",
              "label": "Job Closed",
              "dataType": "boolean",
              "isEnable": true,
              "fieldLock": false,
              "isVisible": true,
              "controlCss": "form-control",
              "isRequired": true,
              "placeholder": "Job Closed",
              "errorMessage": "Job Closure confirmation is required",
              "regexPattern": ""
            },
            {
              "name": "invoicesection",
              "type": "section",
              "label": "Invoice Details",
              "fields": [
                {
                  "name": "invoiceamount",
                  "type": "number",
                  "label": "Invoice Amount",
                  "dataType": "integer",
                  "isEnable": true,
                  "fieldLock": false,
                  "isVisible": true,
                  "controlCss": "form-control",
                  "isRequired": true,
                  "placeholder": "Invoice Amount",
                  "errorMessage": "Invoice Amount is required",
                  "regexPattern": ""
                },
                {
                  "name": "invoicedate",
                  "type": "date",
                  "label": "Invoice Date",
                  "dataType": "date",
                  "isEnable": true,
                  "fieldLock": false,
                  "isVisible": true,
                  "controlCss": "form-control",
                  "isRequired": true,
                  "placeholder": "Invoice Date",
                  "errorMessage": "Invoice Date is required",
                  "regexPattern": ""
                }
              ],
              "dataType": "jsonb",
              "isEnable": true,
              "fieldLock": false,
              "isVisible": true,
              "controlCss": "form-control",
              "isRequired": false,
              "placeholder": "Invoice Details",
              "errorMessage": "Invoice Details is required",
              "regexPattern": ""
            }
          ],
          "dataType": "jsonb",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": false,
          "placeholder": "Job Closure",
          "errorMessage": "Job Closure is required",
          "regexPattern": ""
        }
      ],
      "dataType": "jsonb",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": false,
      "placeholder": "Customer Approval",
      "errorMessage": "Customer Approval is required",
      "regexPattern": ""
    },
    {
      "name": "email_1779436641763",
      "type": "email",
      "label": "Customer Email",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": false,
      "placeholder": "Customer Email",
      "errorMessage": "Customer Email is required",
      "regexPattern": ""
    },
    {
      "name": "email_1779436722342",
      "type": "email",
      "label": "Email",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": true,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": false,
      "placeholder": "Email",
      "errorMessage": "Email is required",
      "regexPattern": ""
    }
  ]
}$sample_json$::jsonb, 1),
    ('preventive-maintenance', 'Preventive Maintenance', 'Plan routine maintenance and document findings, replaced parts, and next service dates.', 'event_repeat', $sample_json${
  "fields": [
    {
      "name": "workorderid",
      "type": "text",
      "label": "Work Order ID",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Work Order ID",
      "errorMessage": "Work Order ID is required",
      "regexPattern": ""
    },
    {
      "name": "assetid",
      "type": "text",
      "label": "Asset ID",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Asset ID",
      "errorMessage": "Asset ID is required",
      "regexPattern": ""
    },
    {
      "name": "maintenancecategory",
      "type": "select",
      "label": "Maintenance Category",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "optionItems": [
        {
          "text": "Routine",
          "value": "routine"
        },
        {
          "text": "Seasonal",
          "value": "seasonal"
        },
        {
          "text": "Condition based",
          "value": "condition-based"
        }
      ],
      "placeholder": "Select category",
      "errorMessage": "Category is required",
      "regexPattern": ""
    },
    {
      "name": "scheduleddate",
      "type": "date",
      "label": "Scheduled Date",
      "dataType": "date",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Scheduled Date",
      "errorMessage": "Scheduled Date is required",
      "regexPattern": ""
    },
    {
      "name": "checklist",
      "type": "section",
      "label": "Maintenance Checklist",
      "fields": [
        {
          "name": "inspectionnotes",
          "type": "textarea",
          "label": "Inspection Notes",
          "dataType": "text",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": true,
          "placeholder": "Record inspection findings",
          "errorMessage": "Inspection notes are required",
          "regexPattern": ""
        },
        {
          "name": "partsreplaced",
          "type": "textarea",
          "label": "Parts Replaced",
          "dataType": "text",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": false,
          "placeholder": "List parts replaced",
          "errorMessage": "Parts replaced are required",
          "regexPattern": ""
        },
        {
          "name": "nextduedate",
          "type": "date",
          "label": "Next Due Date",
          "dataType": "date",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": true,
          "placeholder": "Next Due Date",
          "errorMessage": "Next due date is required",
          "regexPattern": ""
        }
      ],
      "dataType": "jsonb",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": false,
      "placeholder": "Maintenance Checklist",
      "errorMessage": "Checklist is required",
      "regexPattern": ""
    },
    {
      "name": "technician",
      "type": "text",
      "label": "Technician",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Technician name",
      "errorMessage": "Technician is required",
      "regexPattern": ""
    }
  ]
}$sample_json$::jsonb, 2),
    ('equipment-installation', 'Equipment Installation', 'Record equipment installation, commissioning checks, and customer acceptance.', 'precision_manufacturing', $sample_json${
  "fields": [
    {
      "name": "installationid",
      "type": "text",
      "label": "Installation ID",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Installation ID",
      "errorMessage": "Installation ID is required",
      "regexPattern": ""
    },
    {
      "name": "customername",
      "type": "text",
      "label": "Customer Name",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Customer Name",
      "errorMessage": "Customer name is required",
      "regexPattern": ""
    },
    {
      "name": "equipmentmodel",
      "type": "text",
      "label": "Equipment Model",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Equipment Model",
      "errorMessage": "Equipment model is required",
      "regexPattern": ""
    },
    {
      "name": "installationdate",
      "type": "date",
      "label": "Installation Date",
      "dataType": "date",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Installation Date",
      "errorMessage": "Installation date is required",
      "regexPattern": ""
    },
    {
      "name": "installchecks",
      "type": "section",
      "label": "Installation Checks",
      "fields": [
        {
          "name": "serialnumber",
          "type": "text",
          "label": "Serial Number",
          "dataType": "varchar",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": true,
          "placeholder": "Serial Number",
          "errorMessage": "Serial number is required",
          "regexPattern": ""
        },
        {
          "name": "commissioned",
          "type": "checkbox",
          "label": "Commissioning Complete",
          "dataType": "boolean",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": true,
          "placeholder": "Commissioned",
          "errorMessage": "Commissioning status is required",
          "regexPattern": ""
        },
        {
          "name": "installationnotes",
          "type": "textarea",
          "label": "Installation Notes",
          "dataType": "text",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": false,
          "placeholder": "Installation Notes",
          "errorMessage": "Installation notes are required",
          "regexPattern": ""
        }
      ],
      "dataType": "jsonb",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": false,
      "placeholder": "Installation Checks",
      "errorMessage": "Installation checks are required",
      "regexPattern": ""
    },
    {
      "name": "customerapproval",
      "type": "checkbox",
      "label": "Customer Approval",
      "dataType": "boolean",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Customer Approval",
      "errorMessage": "Customer approval is required",
      "regexPattern": ""
    }
  ]
}$sample_json$::jsonb, 3),
    ('safety-inspection', 'Safety Inspection', 'Capture facility risk level, hazards, corrective actions, and follow-up.', 'health_and_safety', $sample_json${
  "fields": [
    {
      "name": "inspectionid",
      "type": "text",
      "label": "Inspection ID",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Inspection ID",
      "errorMessage": "Inspection ID is required",
      "regexPattern": ""
    },
    {
      "name": "site",
      "type": "text",
      "label": "Site / Facility",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Site name",
      "errorMessage": "Site is required",
      "regexPattern": ""
    },
    {
      "name": "inspectiondate",
      "type": "date",
      "label": "Inspection Date",
      "dataType": "date",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Inspection Date",
      "errorMessage": "Inspection date is required",
      "regexPattern": ""
    },
    {
      "name": "risklevel",
      "type": "select",
      "label": "Overall Risk Level",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "optionItems": [
        {
          "text": "Low",
          "value": "low"
        },
        {
          "text": "Moderate",
          "value": "moderate"
        },
        {
          "text": "High",
          "value": "high"
        },
        {
          "text": "Critical",
          "value": "critical"
        }
      ],
      "placeholder": "Select risk level",
      "errorMessage": "Risk level is required",
      "regexPattern": ""
    },
    {
      "name": "hazardsection",
      "type": "section",
      "label": "Hazard Review",
      "fields": [
        {
          "name": "hazardsfound",
          "type": "checkbox",
          "label": "Hazards Found",
          "dataType": "boolean",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": false,
          "placeholder": "Hazards Found",
          "errorMessage": "Hazard status is required",
          "regexPattern": ""
        },
        {
          "name": "hazarddetails",
          "type": "textarea",
          "label": "Hazard Details and Actions",
          "dataType": "text",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": true,
          "placeholder": "Describe hazards and corrective actions",
          "errorMessage": "Hazard details are required",
          "regexPattern": ""
        },
        {
          "name": "followupdate",
          "type": "date",
          "label": "Follow-up Date",
          "dataType": "date",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": false,
          "placeholder": "Follow-up Date",
          "errorMessage": "Follow-up date is required",
          "regexPattern": ""
        }
      ],
      "dataType": "jsonb",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": false,
      "placeholder": "Hazard Review",
      "errorMessage": "Hazard review is required",
      "regexPattern": ""
    },
    {
      "name": "inspector",
      "type": "text",
      "label": "Inspector Name",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Inspector Name",
      "errorMessage": "Inspector name is required",
      "regexPattern": ""
    }
  ]
}$sample_json$::jsonb, 4),
    ('vehicle-maintenance', 'Vehicle Maintenance', 'Track vehicle service work, odometer readings, and upcoming maintenance.', 'directions_car', $sample_json${
  "fields": [
    {
      "name": "vehicleid",
      "type": "text",
      "label": "Vehicle ID",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Vehicle ID",
      "errorMessage": "Vehicle ID is required",
      "regexPattern": ""
    },
    {
      "name": "registration",
      "type": "text",
      "label": "Registration Number",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Registration Number",
      "errorMessage": "Registration number is required",
      "regexPattern": ""
    },
    {
      "name": "servicedate",
      "type": "date",
      "label": "Service Date",
      "dataType": "date",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Service Date",
      "errorMessage": "Service date is required",
      "regexPattern": ""
    },
    {
      "name": "odometer",
      "type": "number",
      "label": "Odometer Reading",
      "dataType": "integer",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Odometer Reading",
      "errorMessage": "Odometer reading is required",
      "regexPattern": ""
    },
    {
      "name": "serviceitems",
      "type": "section",
      "label": "Service Items",
      "fields": [
        {
          "name": "servicecategory",
          "type": "select",
          "label": "Service Category",
          "dataType": "varchar",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": true,
          "optionItems": [
            {
              "text": "Oil and filters",
              "value": "oil-filters"
            },
            {
              "text": "Brakes",
              "value": "brakes"
            },
            {
              "text": "Tires",
              "value": "tires"
            },
            {
              "text": "Other",
              "value": "other"
            }
          ],
          "placeholder": "Select service",
          "errorMessage": "Service category is required",
          "regexPattern": ""
        },
        {
          "name": "workperformed",
          "type": "textarea",
          "label": "Work Performed",
          "dataType": "text",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": true,
          "placeholder": "Describe work performed",
          "errorMessage": "Work performed is required",
          "regexPattern": ""
        },
        {
          "name": "nextservicedate",
          "type": "date",
          "label": "Next Service Date",
          "dataType": "date",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": false,
          "placeholder": "Next Service Date",
          "errorMessage": "Next service date is required",
          "regexPattern": ""
        }
      ],
      "dataType": "jsonb",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": false,
      "placeholder": "Service Items",
      "errorMessage": "Service items are required",
      "regexPattern": ""
    },
    {
      "name": "technician",
      "type": "text",
      "label": "Technician",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Technician",
      "errorMessage": "Technician is required",
      "regexPattern": ""
    }
  ]
}$sample_json$::jsonb, 5),
    ('hvac-service', 'HVAC Service', 'Document HVAC unit readings, diagnosis, and service recommendations.', 'mode_fan', $sample_json${
  "fields": [
    {
      "name": "callnumber",
      "type": "text",
      "label": "Service Call Number",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Call Number",
      "errorMessage": "Call number is required",
      "regexPattern": ""
    },
    {
      "name": "customer",
      "type": "text",
      "label": "Customer / Site",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Customer or site",
      "errorMessage": "Customer is required",
      "regexPattern": ""
    },
    {
      "name": "unittype",
      "type": "select",
      "label": "HVAC Unit Type",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "optionItems": [
        {
          "text": "Split system",
          "value": "split"
        },
        {
          "text": "Rooftop unit",
          "value": "rooftop"
        },
        {
          "text": "Chiller",
          "value": "chiller"
        },
        {
          "text": "Heat pump",
          "value": "heat-pump"
        }
      ],
      "placeholder": "Select unit type",
      "errorMessage": "Unit type is required",
      "regexPattern": ""
    },
    {
      "name": "visitdate",
      "type": "date",
      "label": "Visit Date",
      "dataType": "date",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Visit Date",
      "errorMessage": "Visit date is required",
      "regexPattern": ""
    },
    {
      "name": "readings",
      "type": "section",
      "label": "System Readings",
      "fields": [
        {
          "name": "supplytemperature",
          "type": "number",
          "label": "Supply Temperature",
          "dataType": "decimal",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": true,
          "placeholder": "Supply Temperature",
          "errorMessage": "Supply temperature is required",
          "regexPattern": ""
        },
        {
          "name": "returntemperature",
          "type": "number",
          "label": "Return Temperature",
          "dataType": "decimal",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": true,
          "placeholder": "Return Temperature",
          "errorMessage": "Return temperature is required",
          "regexPattern": ""
        },
        {
          "name": "refrigerantpressure",
          "type": "number",
          "label": "Refrigerant Pressure",
          "dataType": "decimal",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": false,
          "placeholder": "Pressure",
          "errorMessage": "Pressure is required",
          "regexPattern": ""
        }
      ],
      "dataType": "jsonb",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": false,
      "placeholder": "System Readings",
      "errorMessage": "System readings are required",
      "regexPattern": ""
    },
    {
      "name": "diagnosis",
      "type": "textarea",
      "label": "Diagnosis / Recommendations",
      "dataType": "text",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Diagnosis and recommendations",
      "errorMessage": "Diagnosis is required",
      "regexPattern": ""
    }
  ]
}$sample_json$::jsonb, 6),
    ('electrical-inspection', 'Electrical Inspection', 'Record panel readings, grounding checks, defects, and inspection results.', 'electrical_services', $sample_json${
  "fields": [
    {
      "name": "inspectionnumber",
      "type": "text",
      "label": "Inspection Number",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Inspection Number",
      "errorMessage": "Inspection number is required",
      "regexPattern": ""
    },
    {
      "name": "facility",
      "type": "text",
      "label": "Facility",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Facility",
      "errorMessage": "Facility is required",
      "regexPattern": ""
    },
    {
      "name": "panelid",
      "type": "text",
      "label": "Electrical Panel ID",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Panel ID",
      "errorMessage": "Panel ID is required",
      "regexPattern": ""
    },
    {
      "name": "inspectiondate",
      "type": "date",
      "label": "Inspection Date",
      "dataType": "date",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Inspection Date",
      "errorMessage": "Inspection date is required",
      "regexPattern": ""
    },
    {
      "name": "electricalchecks",
      "type": "section",
      "label": "Electrical Safety Checks",
      "fields": [
        {
          "name": "voltage",
          "type": "number",
          "label": "Measured Voltage",
          "dataType": "decimal",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": true,
          "placeholder": "Measured Voltage",
          "errorMessage": "Voltage is required",
          "regexPattern": ""
        },
        {
          "name": "groundingverified",
          "type": "checkbox",
          "label": "Grounding Verified",
          "dataType": "boolean",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": true,
          "placeholder": "Grounding Verified",
          "errorMessage": "Grounding status is required",
          "regexPattern": ""
        },
        {
          "name": "defects",
          "type": "textarea",
          "label": "Defects / Corrective Work",
          "dataType": "text",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": false,
          "placeholder": "Describe any defects",
          "errorMessage": "Defect details are required",
          "regexPattern": ""
        }
      ],
      "dataType": "jsonb",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": false,
      "placeholder": "Safety Checks",
      "errorMessage": "Safety checks are required",
      "regexPattern": ""
    },
    {
      "name": "result",
      "type": "select",
      "label": "Inspection Result",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "optionItems": [
        {
          "text": "Pass",
          "value": "pass"
        },
        {
          "text": "Pass with actions",
          "value": "actions"
        },
        {
          "text": "Fail",
          "value": "fail"
        }
      ],
      "placeholder": "Select result",
      "errorMessage": "Result is required",
      "regexPattern": ""
    }
  ]
}$sample_json$::jsonb, 7),
    ('plumbing-repair', 'Plumbing Repair', 'Capture a plumbing issue, repair actions, leak tests, and labor time.', 'plumbing', $sample_json${
  "fields": [
    {
      "name": "repairjobid",
      "type": "text",
      "label": "Repair Job ID",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Repair Job ID",
      "errorMessage": "Repair job ID is required",
      "regexPattern": ""
    },
    {
      "name": "customeraddress",
      "type": "textarea",
      "label": "Customer Address",
      "dataType": "text",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Service address",
      "errorMessage": "Customer address is required",
      "regexPattern": ""
    },
    {
      "name": "plumbingissue",
      "type": "select",
      "label": "Issue Type",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "optionItems": [
        {
          "text": "Leak",
          "value": "leak"
        },
        {
          "text": "Blocked drain",
          "value": "blockage"
        },
        {
          "text": "Water heater",
          "value": "heater"
        },
        {
          "text": "Fixture repair",
          "value": "fixture"
        }
      ],
      "placeholder": "Select issue",
      "errorMessage": "Issue type is required",
      "regexPattern": ""
    },
    {
      "name": "arrivaldate",
      "type": "date",
      "label": "Arrival Date",
      "dataType": "date",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Arrival Date",
      "errorMessage": "Arrival date is required",
      "regexPattern": ""
    },
    {
      "name": "repairdetails",
      "type": "section",
      "label": "Repair Details",
      "fields": [
        {
          "name": "locationofissue",
          "type": "text",
          "label": "Location of Issue",
          "dataType": "varchar",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": true,
          "placeholder": "Room / fixture",
          "errorMessage": "Issue location is required",
          "regexPattern": ""
        },
        {
          "name": "repairdescription",
          "type": "textarea",
          "label": "Repair Description",
          "dataType": "text",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": true,
          "placeholder": "Work completed",
          "errorMessage": "Repair description is required",
          "regexPattern": ""
        },
        {
          "name": "leaktestpassed",
          "type": "checkbox",
          "label": "Leak Test Passed",
          "dataType": "boolean",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": false,
          "placeholder": "Leak test passed",
          "errorMessage": "Leak test status is required",
          "regexPattern": ""
        }
      ],
      "dataType": "jsonb",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": false,
      "placeholder": "Repair Details",
      "errorMessage": "Repair details are required",
      "regexPattern": ""
    },
    {
      "name": "laborhours",
      "type": "number",
      "label": "Labor Hours",
      "dataType": "decimal",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Labor Hours",
      "errorMessage": "Labor hours are required",
      "regexPattern": ""
    }
  ]
}$sample_json$::jsonb, 8),
    ('warranty-claim', 'Warranty Claim', 'Collect product, purchase, failure, and requested warranty resolution details.', 'verified_user', $sample_json${
  "fields": [
    {
      "name": "claimnumber",
      "type": "text",
      "label": "Claim Number",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Claim Number",
      "errorMessage": "Claim number is required",
      "regexPattern": ""
    },
    {
      "name": "customername",
      "type": "text",
      "label": "Customer Name",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Customer Name",
      "errorMessage": "Customer name is required",
      "regexPattern": ""
    },
    {
      "name": "productserial",
      "type": "text",
      "label": "Product Serial Number",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Serial Number",
      "errorMessage": "Serial number is required",
      "regexPattern": ""
    },
    {
      "name": "purchasedate",
      "type": "date",
      "label": "Purchase Date",
      "dataType": "date",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Purchase Date",
      "errorMessage": "Purchase date is required",
      "regexPattern": ""
    },
    {
      "name": "claimdetails",
      "type": "section",
      "label": "Claim Details",
      "fields": [
        {
          "name": "failuredate",
          "type": "date",
          "label": "Failure Date",
          "dataType": "date",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": true,
          "placeholder": "Failure Date",
          "errorMessage": "Failure date is required",
          "regexPattern": ""
        },
        {
          "name": "failuredescription",
          "type": "textarea",
          "label": "Failure Description",
          "dataType": "text",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": true,
          "placeholder": "Describe the failure",
          "errorMessage": "Failure description is required",
          "regexPattern": ""
        },
        {
          "name": "requestedresolution",
          "type": "select",
          "label": "Requested Resolution",
          "dataType": "varchar",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": true,
          "optionItems": [
            {
              "text": "Repair",
              "value": "repair"
            },
            {
              "text": "Replacement",
              "value": "replacement"
            },
            {
              "text": "Refund",
              "value": "refund"
            }
          ],
          "placeholder": "Select resolution",
          "errorMessage": "Resolution is required",
          "regexPattern": ""
        }
      ],
      "dataType": "jsonb",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": false,
      "placeholder": "Claim Details",
      "errorMessage": "Claim details are required",
      "regexPattern": ""
    },
    {
      "name": "proofattached",
      "type": "checkbox",
      "label": "Proof of Purchase Attached",
      "dataType": "boolean",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Proof attached",
      "errorMessage": "Proof status is required",
      "regexPattern": ""
    }
  ]
}$sample_json$::jsonb, 9),
    ('site-survey', 'Site Survey', 'Record site access, location, conditions, and equipment requirements.', 'location_searching', $sample_json${
  "fields": [
    {
      "name": "surveyid",
      "type": "text",
      "label": "Survey ID",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Survey ID",
      "errorMessage": "Survey ID is required",
      "regexPattern": ""
    },
    {
      "name": "sitecontact",
      "type": "text",
      "label": "Site Contact",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Site Contact",
      "errorMessage": "Site contact is required",
      "regexPattern": ""
    },
    {
      "name": "surveydate",
      "type": "date",
      "label": "Survey Date",
      "dataType": "date",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Survey Date",
      "errorMessage": "Survey date is required",
      "regexPattern": ""
    },
    {
      "name": "siteaddress",
      "type": "textarea",
      "label": "Site Address",
      "dataType": "text",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Full site address",
      "errorMessage": "Site address is required",
      "regexPattern": ""
    },
    {
      "name": "siteconditions",
      "type": "section",
      "label": "Site Conditions",
      "fields": [
        {
          "name": "gpslocation",
          "type": "gps",
          "label": "GPS Location",
          "dataType": "jsonb",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": false,
          "placeholder": "GPS Location",
          "errorMessage": "GPS location is required",
          "regexPattern": ""
        },
        {
          "name": "accessnotes",
          "type": "textarea",
          "label": "Access Notes",
          "dataType": "text",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": false,
          "placeholder": "Access and parking details",
          "errorMessage": "Access notes are required",
          "regexPattern": ""
        },
        {
          "name": "surveyrequirements",
          "type": "textarea",
          "label": "Equipment / Utility Requirements",
          "dataType": "text",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": true,
          "placeholder": "Document site requirements",
          "errorMessage": "Requirements are required",
          "regexPattern": ""
        }
      ],
      "dataType": "jsonb",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": false,
      "placeholder": "Site Conditions",
      "errorMessage": "Site conditions are required",
      "regexPattern": ""
    },
    {
      "name": "surveyoutcome",
      "type": "select",
      "label": "Survey Outcome",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "optionItems": [
        {
          "text": "Ready",
          "value": "ready"
        },
        {
          "text": "Ready with actions",
          "value": "actions"
        },
        {
          "text": "Reschedule",
          "value": "reschedule"
        }
      ],
      "placeholder": "Select outcome",
      "errorMessage": "Outcome is required",
      "regexPattern": ""
    }
  ]
}$sample_json$::jsonb, 10),
    ('technician-timesheet', 'Technician Timesheet', 'Log shift details, job time entries, breaks, and supervisor approval.', 'schedule', $sample_json${
  "fields": [
    {
      "name": "technicianid",
      "type": "text",
      "label": "Technician ID",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Technician ID",
      "errorMessage": "Technician ID is required",
      "regexPattern": ""
    },
    {
      "name": "timesheetdate",
      "type": "date",
      "label": "Timesheet Date",
      "dataType": "date",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Timesheet Date",
      "errorMessage": "Timesheet date is required",
      "regexPattern": ""
    },
    {
      "name": "shift",
      "type": "select",
      "label": "Shift",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "optionItems": [
        {
          "text": "Day",
          "value": "day"
        },
        {
          "text": "Evening",
          "value": "evening"
        },
        {
          "text": "Night",
          "value": "night"
        }
      ],
      "placeholder": "Select shift",
      "errorMessage": "Shift is required",
      "regexPattern": ""
    },
    {
      "name": "workentries",
      "type": "repeater",
      "label": "Work Entries",
      "fields": [
        {
          "name": "jobreference",
          "type": "text",
          "label": "Job Reference",
          "dataType": "varchar",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": true,
          "placeholder": "Job Reference",
          "errorMessage": "Job reference is required",
          "regexPattern": ""
        },
        {
          "name": "starttime",
          "type": "time",
          "label": "Start Time",
          "dataType": "timestamp",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": true,
          "placeholder": "Start Time",
          "errorMessage": "Start time is required",
          "regexPattern": ""
        },
        {
          "name": "endtime",
          "type": "time",
          "label": "End Time",
          "dataType": "timestamp",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": true,
          "placeholder": "End Time",
          "errorMessage": "End time is required",
          "regexPattern": ""
        },
        {
          "name": "tasksummary",
          "type": "textarea",
          "label": "Task Summary",
          "dataType": "text",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": true,
          "placeholder": "Work completed",
          "errorMessage": "Task summary is required",
          "regexPattern": ""
        }
      ],
      "dataType": "jsonb",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": false,
      "placeholder": "Work Entries",
      "errorMessage": "Work entries are required",
      "regexPattern": ""
    },
    {
      "name": "breakminutes",
      "type": "number",
      "label": "Break Minutes",
      "dataType": "integer",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Break Minutes",
      "errorMessage": "Break minutes are required",
      "regexPattern": ""
    },
    {
      "name": "supervisorapproval",
      "type": "checkbox",
      "label": "Supervisor Approved",
      "dataType": "boolean",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": false,
      "placeholder": "Supervisor Approved",
      "errorMessage": "Approval status is required",
      "regexPattern": ""
    }
  ]
}$sample_json$::jsonb, 11),
    ('parts-request', 'Parts Request', 'Request job-related parts with quantities, delivery needs, and priority.', 'inventory_2', $sample_json${
  "fields": [
    {
      "name": "requestid",
      "type": "text",
      "label": "Request ID",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Request ID",
      "errorMessage": "Request ID is required",
      "regexPattern": ""
    },
    {
      "name": "requestedby",
      "type": "text",
      "label": "Requested By",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Technician name",
      "errorMessage": "Requester is required",
      "regexPattern": ""
    },
    {
      "name": "jobnumber",
      "type": "text",
      "label": "Related Job Number",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Job Number",
      "errorMessage": "Job number is required",
      "regexPattern": ""
    },
    {
      "name": "neededby",
      "type": "date",
      "label": "Needed By",
      "dataType": "date",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Needed By",
      "errorMessage": "Needed-by date is required",
      "regexPattern": ""
    },
    {
      "name": "partdetails",
      "type": "repeater",
      "label": "Requested Parts",
      "fields": [
        {
          "name": "partnumber",
          "type": "text",
          "label": "Part Number",
          "dataType": "varchar",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": true,
          "placeholder": "Part Number",
          "errorMessage": "Part number is required",
          "regexPattern": ""
        },
        {
          "name": "partdescription",
          "type": "text",
          "label": "Description",
          "dataType": "varchar",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": true,
          "placeholder": "Part Description",
          "errorMessage": "Description is required",
          "regexPattern": ""
        },
        {
          "name": "quantity",
          "type": "number",
          "label": "Quantity",
          "dataType": "integer",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": true,
          "placeholder": "Quantity",
          "errorMessage": "Quantity is required",
          "regexPattern": ""
        }
      ],
      "dataType": "jsonb",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Requested Parts",
      "errorMessage": "Parts are required",
      "regexPattern": ""
    },
    {
      "name": "priority",
      "type": "select",
      "label": "Request Priority",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "optionItems": [
        {
          "text": "Standard",
          "value": "standard"
        },
        {
          "text": "Urgent",
          "value": "urgent"
        }
      ],
      "placeholder": "Select priority",
      "errorMessage": "Priority is required",
      "regexPattern": ""
    }
  ]
}$sample_json$::jsonb, 12),
    ('service-visit-report', 'Service Visit Report', 'Summarize a customer visit, actions performed, and visit outcome.', 'summarize', $sample_json${
  "fields": [
    {
      "name": "visitid",
      "type": "text",
      "label": "Visit ID",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Visit ID",
      "errorMessage": "Visit ID is required",
      "regexPattern": ""
    },
    {
      "name": "customer",
      "type": "text",
      "label": "Customer",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Customer",
      "errorMessage": "Customer is required",
      "regexPattern": ""
    },
    {
      "name": "visitdate",
      "type": "date",
      "label": "Visit Date",
      "dataType": "date",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Visit Date",
      "errorMessage": "Visit date is required",
      "regexPattern": ""
    },
    {
      "name": "arrivaltime",
      "type": "time",
      "label": "Arrival Time",
      "dataType": "timestamp",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Arrival Time",
      "errorMessage": "Arrival time is required",
      "regexPattern": ""
    },
    {
      "name": "visitreport",
      "type": "section",
      "label": "Visit Summary",
      "fields": [
        {
          "name": "reportedissue",
          "type": "textarea",
          "label": "Reported Issue",
          "dataType": "text",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": true,
          "placeholder": "Customer-reported issue",
          "errorMessage": "Reported issue is required",
          "regexPattern": ""
        },
        {
          "name": "actionsperformed",
          "type": "textarea",
          "label": "Actions Performed",
          "dataType": "text",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": true,
          "placeholder": "Actions and outcomes",
          "errorMessage": "Actions performed are required",
          "regexPattern": ""
        },
        {
          "name": "visitoutcome",
          "type": "select",
          "label": "Visit Outcome",
          "dataType": "varchar",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": true,
          "optionItems": [
            {
              "text": "Resolved",
              "value": "resolved"
            },
            {
              "text": "Follow-up required",
              "value": "follow-up"
            },
            {
              "text": "No access",
              "value": "no-access"
            }
          ],
          "placeholder": "Select outcome",
          "errorMessage": "Outcome is required",
          "regexPattern": ""
        }
      ],
      "dataType": "jsonb",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": false,
      "placeholder": "Visit Summary",
      "errorMessage": "Visit summary is required",
      "regexPattern": ""
    },
    {
      "name": "customeremail",
      "type": "email",
      "label": "Customer Email",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": false,
      "placeholder": "Customer Email",
      "errorMessage": "Enter a valid email",
      "regexPattern": ""
    }
  ]
}$sample_json$::jsonb, 13),
    ('incident-report', 'Incident Report', 'Report a workplace incident, immediate response, and incident classification.', 'report_problem', $sample_json${
  "fields": [
    {
      "name": "incidentnumber",
      "type": "text",
      "label": "Incident Number",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Incident Number",
      "errorMessage": "Incident number is required",
      "regexPattern": ""
    },
    {
      "name": "incidentdate",
      "type": "date",
      "label": "Incident Date",
      "dataType": "date",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Incident Date",
      "errorMessage": "Incident date is required",
      "regexPattern": ""
    },
    {
      "name": "incidenttime",
      "type": "time",
      "label": "Incident Time",
      "dataType": "timestamp",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Incident Time",
      "errorMessage": "Incident time is required",
      "regexPattern": ""
    },
    {
      "name": "location",
      "type": "text",
      "label": "Incident Location",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Location",
      "errorMessage": "Location is required",
      "regexPattern": ""
    },
    {
      "name": "incidentreview",
      "type": "section",
      "label": "Incident Review",
      "fields": [
        {
          "name": "incidenttype",
          "type": "select",
          "label": "Incident Type",
          "dataType": "varchar",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": true,
          "optionItems": [
            {
              "text": "Injury",
              "value": "injury"
            },
            {
              "text": "Property damage",
              "value": "damage"
            },
            {
              "text": "Near miss",
              "value": "near-miss"
            },
            {
              "text": "Environmental",
              "value": "environmental"
            }
          ],
          "placeholder": "Select incident type",
          "errorMessage": "Incident type is required",
          "regexPattern": ""
        },
        {
          "name": "description",
          "type": "textarea",
          "label": "Incident Description",
          "dataType": "text",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": true,
          "placeholder": "What happened?",
          "errorMessage": "Description is required",
          "regexPattern": ""
        },
        {
          "name": "immediateactions",
          "type": "textarea",
          "label": "Immediate Actions Taken",
          "dataType": "text",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": true,
          "placeholder": "Actions taken",
          "errorMessage": "Immediate actions are required",
          "regexPattern": ""
        }
      ],
      "dataType": "jsonb",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": false,
      "placeholder": "Incident Review",
      "errorMessage": "Incident review is required",
      "regexPattern": ""
    },
    {
      "name": "reportedby",
      "type": "text",
      "label": "Reported By",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Reported By",
      "errorMessage": "Reporter is required",
      "regexPattern": ""
    }
  ]
}$sample_json$::jsonb, 14),
    ('quality-checklist', 'Quality Checklist', 'Review job quality, safety compliance, and corrective actions.', 'fact_check', $sample_json${
  "fields": [
    {
      "name": "checklistid",
      "type": "text",
      "label": "Checklist ID",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Checklist ID",
      "errorMessage": "Checklist ID is required",
      "regexPattern": ""
    },
    {
      "name": "jobreference",
      "type": "text",
      "label": "Job Reference",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Job Reference",
      "errorMessage": "Job reference is required",
      "regexPattern": ""
    },
    {
      "name": "reviewdate",
      "type": "date",
      "label": "Review Date",
      "dataType": "date",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Review Date",
      "errorMessage": "Review date is required",
      "regexPattern": ""
    },
    {
      "name": "qualitychecks",
      "type": "section",
      "label": "Quality Checks",
      "fields": [
        {
          "name": "workmatchesbrief",
          "type": "checkbox",
          "label": "Work Matches Job Brief",
          "dataType": "boolean",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": true,
          "placeholder": "Work matches brief",
          "errorMessage": "Work match status is required",
          "regexPattern": ""
        },
        {
          "name": "safetystandardsmet",
          "type": "checkbox",
          "label": "Safety Standards Met",
          "dataType": "boolean",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": true,
          "placeholder": "Safety standards met",
          "errorMessage": "Safety status is required",
          "regexPattern": ""
        },
        {
          "name": "qualitynotes",
          "type": "textarea",
          "label": "Quality Notes",
          "dataType": "text",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": false,
          "placeholder": "Observations and actions",
          "errorMessage": "Quality notes are required",
          "regexPattern": ""
        }
      ],
      "dataType": "jsonb",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": false,
      "placeholder": "Quality Checks",
      "errorMessage": "Quality checks are required",
      "regexPattern": ""
    },
    {
      "name": "qualityrating",
      "type": "select",
      "label": "Quality Rating",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "optionItems": [
        {
          "text": "Excellent",
          "value": "excellent"
        },
        {
          "text": "Acceptable",
          "value": "acceptable"
        },
        {
          "text": "Needs rework",
          "value": "rework"
        }
      ],
      "placeholder": "Select rating",
      "errorMessage": "Rating is required",
      "regexPattern": ""
    },
    {
      "name": "reviewer",
      "type": "text",
      "label": "Reviewer",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Reviewer Name",
      "errorMessage": "Reviewer is required",
      "regexPattern": ""
    }
  ]
}$sample_json$::jsonb, 15),
    ('inventory-audit', 'Inventory Audit', 'Compare expected and counted stock and record discrepancies.', 'inventory', $sample_json${
  "fields": [
    {
      "name": "auditid",
      "type": "text",
      "label": "Audit ID",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Audit ID",
      "errorMessage": "Audit ID is required",
      "regexPattern": ""
    },
    {
      "name": "warehouse",
      "type": "text",
      "label": "Warehouse / Store",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Location",
      "errorMessage": "Location is required",
      "regexPattern": ""
    },
    {
      "name": "auditdate",
      "type": "date",
      "label": "Audit Date",
      "dataType": "date",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Audit Date",
      "errorMessage": "Audit date is required",
      "regexPattern": ""
    },
    {
      "name": "auditor",
      "type": "text",
      "label": "Auditor",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Auditor Name",
      "errorMessage": "Auditor is required",
      "regexPattern": ""
    },
    {
      "name": "audititems",
      "type": "repeater",
      "label": "Audited Items",
      "fields": [
        {
          "name": "sku",
          "type": "text",
          "label": "SKU / Part Number",
          "dataType": "varchar",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": true,
          "placeholder": "SKU",
          "errorMessage": "SKU is required",
          "regexPattern": ""
        },
        {
          "name": "expectedquantity",
          "type": "number",
          "label": "Expected Quantity",
          "dataType": "integer",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": true,
          "placeholder": "Expected",
          "errorMessage": "Expected quantity is required",
          "regexPattern": ""
        },
        {
          "name": "countedquantity",
          "type": "number",
          "label": "Counted Quantity",
          "dataType": "integer",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": true,
          "placeholder": "Counted",
          "errorMessage": "Counted quantity is required",
          "regexPattern": ""
        }
      ],
      "dataType": "jsonb",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Audited Items",
      "errorMessage": "Audited items are required",
      "regexPattern": ""
    },
    {
      "name": "discrepancyaction",
      "type": "textarea",
      "label": "Discrepancy / Action Notes",
      "dataType": "text",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": false,
      "placeholder": "Explain discrepancies",
      "errorMessage": "Discrepancy notes are required",
      "regexPattern": ""
    }
  ]
}$sample_json$::jsonb, 16),
    ('asset-handover', 'Asset Handover', 'Document asset condition, handover parties, and recipient acknowledgement.', 'swap_horiz', $sample_json${
  "fields": [
    {
      "name": "handoverid",
      "type": "text",
      "label": "Handover ID",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Handover ID",
      "errorMessage": "Handover ID is required",
      "regexPattern": ""
    },
    {
      "name": "assetname",
      "type": "text",
      "label": "Asset Name",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Asset Name",
      "errorMessage": "Asset name is required",
      "regexPattern": ""
    },
    {
      "name": "assetserial",
      "type": "text",
      "label": "Asset Serial Number",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Serial Number",
      "errorMessage": "Serial number is required",
      "regexPattern": ""
    },
    {
      "name": "handoverdate",
      "type": "date",
      "label": "Handover Date",
      "dataType": "date",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Handover Date",
      "errorMessage": "Handover date is required",
      "regexPattern": ""
    },
    {
      "name": "handoverparties",
      "type": "section",
      "label": "Handover Parties",
      "fields": [
        {
          "name": "issuedto",
          "type": "text",
          "label": "Issued To",
          "dataType": "varchar",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": true,
          "placeholder": "Recipient name",
          "errorMessage": "Recipient is required",
          "regexPattern": ""
        },
        {
          "name": "issuedby",
          "type": "text",
          "label": "Issued By",
          "dataType": "varchar",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": true,
          "placeholder": "Issuer name",
          "errorMessage": "Issuer is required",
          "regexPattern": ""
        },
        {
          "name": "condition",
          "type": "select",
          "label": "Asset Condition",
          "dataType": "varchar",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": true,
          "optionItems": [
            {
              "text": "New",
              "value": "new"
            },
            {
              "text": "Good",
              "value": "good"
            },
            {
              "text": "Needs attention",
              "value": "attention"
            }
          ],
          "placeholder": "Select condition",
          "errorMessage": "Condition is required",
          "regexPattern": ""
        }
      ],
      "dataType": "jsonb",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": false,
      "placeholder": "Handover Parties",
      "errorMessage": "Handover details are required",
      "regexPattern": ""
    },
    {
      "name": "acknowledged",
      "type": "checkbox",
      "label": "Recipient Acknowledgement",
      "dataType": "boolean",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Acknowledged",
      "errorMessage": "Acknowledgement is required",
      "regexPattern": ""
    }
  ]
}$sample_json$::jsonb, 17),
    ('service-quotation', 'Service Quotation', 'Prepare a customer quote with work lines, pricing, validity, and terms.', 'request_quote', $sample_json${
  "fields": [
    {
      "name": "quotationnumber",
      "type": "text",
      "label": "Quotation Number",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Quotation Number",
      "errorMessage": "Quotation number is required",
      "regexPattern": ""
    },
    {
      "name": "customername",
      "type": "text",
      "label": "Customer Name",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Customer Name",
      "errorMessage": "Customer name is required",
      "regexPattern": ""
    },
    {
      "name": "validuntil",
      "type": "date",
      "label": "Valid Until",
      "dataType": "date",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Valid Until",
      "errorMessage": "Valid-until date is required",
      "regexPattern": ""
    },
    {
      "name": "quotelines",
      "type": "repeater",
      "label": "Quoted Work / Parts",
      "fields": [
        {
          "name": "itemdescription",
          "type": "text",
          "label": "Item Description",
          "dataType": "varchar",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": true,
          "placeholder": "Description",
          "errorMessage": "Item description is required",
          "regexPattern": ""
        },
        {
          "name": "quantity",
          "type": "number",
          "label": "Quantity",
          "dataType": "integer",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": true,
          "placeholder": "Quantity",
          "errorMessage": "Quantity is required",
          "regexPattern": ""
        },
        {
          "name": "unitprice",
          "type": "number",
          "label": "Unit Price",
          "dataType": "decimal",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": true,
          "placeholder": "Unit Price",
          "errorMessage": "Unit price is required",
          "regexPattern": ""
        }
      ],
      "dataType": "jsonb",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Quoted Work / Parts",
      "errorMessage": "Quotation lines are required",
      "regexPattern": ""
    },
    {
      "name": "taxamount",
      "type": "number",
      "label": "Tax Amount",
      "dataType": "decimal",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": false,
      "placeholder": "Tax Amount",
      "errorMessage": "Tax amount is required",
      "regexPattern": ""
    },
    {
      "name": "terms",
      "type": "textarea",
      "label": "Terms and Conditions",
      "dataType": "text",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Quotation terms",
      "errorMessage": "Terms are required",
      "regexPattern": ""
    }
  ]
}$sample_json$::jsonb, 18),
    ('customer-feedback', 'Customer Feedback', 'Collect service ratings, customer comments, and contact permission.', 'rate_review', $sample_json${
  "fields": [
    {
      "name": "feedbackid",
      "type": "text",
      "label": "Feedback ID",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Feedback ID",
      "errorMessage": "Feedback ID is required",
      "regexPattern": ""
    },
    {
      "name": "customername",
      "type": "text",
      "label": "Customer Name",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Customer Name",
      "errorMessage": "Customer name is required",
      "regexPattern": ""
    },
    {
      "name": "jobreference",
      "type": "text",
      "label": "Related Job / Visit",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": false,
      "placeholder": "Job or visit reference",
      "errorMessage": "Reference is required",
      "regexPattern": ""
    },
    {
      "name": "feedbackdate",
      "type": "date",
      "label": "Feedback Date",
      "dataType": "date",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Feedback Date",
      "errorMessage": "Feedback date is required",
      "regexPattern": ""
    },
    {
      "name": "ratings",
      "type": "section",
      "label": "Service Ratings",
      "fields": [
        {
          "name": "overallrating",
          "type": "select",
          "label": "Overall Rating",
          "dataType": "varchar",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": true,
          "optionItems": [
            {
              "text": "1 - Poor",
              "value": "1"
            },
            {
              "text": "2 - Fair",
              "value": "2"
            },
            {
              "text": "3 - Good",
              "value": "3"
            },
            {
              "text": "4 - Very Good",
              "value": "4"
            },
            {
              "text": "5 - Excellent",
              "value": "5"
            }
          ],
          "placeholder": "Choose rating",
          "errorMessage": "Overall rating is required",
          "regexPattern": ""
        },
        {
          "name": "techniciancourtesy",
          "type": "checkbox",
          "label": "Technician Was Courteous",
          "dataType": "boolean",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": false,
          "placeholder": "Courteous",
          "errorMessage": "Courtesy response is required",
          "regexPattern": ""
        },
        {
          "name": "comments",
          "type": "textarea",
          "label": "Additional Comments",
          "dataType": "text",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": false,
          "placeholder": "Share your comments",
          "errorMessage": "Comments are required",
          "regexPattern": ""
        }
      ],
      "dataType": "jsonb",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": false,
      "placeholder": "Service Ratings",
      "errorMessage": "Ratings are required",
      "regexPattern": ""
    },
    {
      "name": "contactpermission",
      "type": "checkbox",
      "label": "May We Contact You?",
      "dataType": "boolean",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": false,
      "placeholder": "Contact permission",
      "errorMessage": "Contact permission is required",
      "regexPattern": ""
    }
  ]
}$sample_json$::jsonb, 19),
    ('compliance-audit', 'Compliance Audit', 'Record audit scope, standard, findings, and lead auditor details.', 'fact_check', $sample_json${
  "fields": [
    {
      "name": "auditnumber",
      "type": "text",
      "label": "Audit Number",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Audit Number",
      "errorMessage": "Audit number is required",
      "regexPattern": ""
    },
    {
      "name": "standard",
      "type": "select",
      "label": "Standard / Regulation",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "optionItems": [
        {
          "text": "ISO 9001",
          "value": "iso-9001"
        },
        {
          "text": "ISO 14001",
          "value": "iso-14001"
        },
        {
          "text": "OSHA",
          "value": "osha"
        },
        {
          "text": "Internal",
          "value": "internal"
        }
      ],
      "placeholder": "Select standard",
      "errorMessage": "Standard is required",
      "regexPattern": ""
    },
    {
      "name": "auditdate",
      "type": "date",
      "label": "Audit Date",
      "dataType": "date",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Audit Date",
      "errorMessage": "Audit date is required",
      "regexPattern": ""
    },
    {
      "name": "auditscope",
      "type": "textarea",
      "label": "Audit Scope",
      "dataType": "text",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Areas and processes covered",
      "errorMessage": "Audit scope is required",
      "regexPattern": ""
    },
    {
      "name": "findings",
      "type": "repeater",
      "label": "Audit Findings",
      "fields": [
        {
          "name": "clausereference",
          "type": "text",
          "label": "Clause / Requirement",
          "dataType": "varchar",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": true,
          "placeholder": "Clause reference",
          "errorMessage": "Clause reference is required",
          "regexPattern": ""
        },
        {
          "name": "findingtype",
          "type": "select",
          "label": "Finding Type",
          "dataType": "varchar",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": true,
          "optionItems": [
            {
              "text": "Conformity",
              "value": "conformity"
            },
            {
              "text": "Minor nonconformity",
              "value": "minor"
            },
            {
              "text": "Major nonconformity",
              "value": "major"
            },
            {
              "text": "Observation",
              "value": "observation"
            }
          ],
          "placeholder": "Select finding",
          "errorMessage": "Finding type is required",
          "regexPattern": ""
        },
        {
          "name": "findingdetails",
          "type": "textarea",
          "label": "Finding Details",
          "dataType": "text",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": true,
          "placeholder": "Evidence and details",
          "errorMessage": "Finding details are required",
          "regexPattern": ""
        }
      ],
      "dataType": "jsonb",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": false,
      "placeholder": "Audit Findings",
      "errorMessage": "Audit findings are required",
      "regexPattern": ""
    },
    {
      "name": "auditorname",
      "type": "text",
      "label": "Lead Auditor",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Auditor Name",
      "errorMessage": "Lead auditor is required",
      "regexPattern": ""
    }
  ]
}$sample_json$::jsonb, 20),
    ('equipment-commissioning', 'Equipment Commissioning', 'Verify operational and safety tests before placing equipment in service.', 'settings_suggest', $sample_json${
  "fields": [
    {
      "name": "commissioningid",
      "type": "text",
      "label": "Commissioning ID",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Commissioning ID",
      "errorMessage": "Commissioning ID is required",
      "regexPattern": ""
    },
    {
      "name": "equipmentname",
      "type": "text",
      "label": "Equipment Name",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Equipment Name",
      "errorMessage": "Equipment name is required",
      "regexPattern": ""
    },
    {
      "name": "manufacturer",
      "type": "text",
      "label": "Manufacturer",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Manufacturer",
      "errorMessage": "Manufacturer is required",
      "regexPattern": ""
    },
    {
      "name": "commissioningdate",
      "type": "date",
      "label": "Commissioning Date",
      "dataType": "date",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Commissioning Date",
      "errorMessage": "Commissioning date is required",
      "regexPattern": ""
    },
    {
      "name": "testresults",
      "type": "section",
      "label": "Commissioning Tests",
      "fields": [
        {
          "name": "operationaltest",
          "type": "checkbox",
          "label": "Operational Test Passed",
          "dataType": "boolean",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": true,
          "placeholder": "Operational Test Passed",
          "errorMessage": "Operational test status is required",
          "regexPattern": ""
        },
        {
          "name": "safetystest",
          "type": "checkbox",
          "label": "Safety Test Passed",
          "dataType": "boolean",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": true,
          "placeholder": "Safety Test Passed",
          "errorMessage": "Safety test status is required",
          "regexPattern": ""
        },
        {
          "name": "testnotes",
          "type": "textarea",
          "label": "Test Notes",
          "dataType": "text",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": false,
          "placeholder": "Test readings and observations",
          "errorMessage": "Test notes are required",
          "regexPattern": ""
        }
      ],
      "dataType": "jsonb",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": false,
      "placeholder": "Commissioning Tests",
      "errorMessage": "Test results are required",
      "regexPattern": ""
    },
    {
      "name": "commissionedby",
      "type": "text",
      "label": "Commissioned By",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Technician Name",
      "errorMessage": "Technician is required",
      "regexPattern": ""
    }
  ]
}$sample_json$::jsonb, 21),
    ('emergency-callout', 'Emergency Callout', 'Capture urgent callout severity, dispatch details, and the reported issue.', 'emergency', $sample_json${
  "fields": [
    {
      "name": "calloutid",
      "type": "text",
      "label": "Callout ID",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Callout ID",
      "errorMessage": "Callout ID is required",
      "regexPattern": ""
    },
    {
      "name": "reportedby",
      "type": "text",
      "label": "Reported By",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Contact Name",
      "errorMessage": "Reporter is required",
      "regexPattern": ""
    },
    {
      "name": "callbacknumber",
      "type": "tel",
      "label": "Callback Number",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Callback Number",
      "errorMessage": "Callback number is required",
      "regexPattern": ""
    },
    {
      "name": "severity",
      "type": "select",
      "label": "Severity",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "optionItems": [
        {
          "text": "Urgent",
          "value": "urgent"
        },
        {
          "text": "High",
          "value": "high"
        },
        {
          "text": "Standard",
          "value": "standard"
        }
      ],
      "placeholder": "Select severity",
      "errorMessage": "Severity is required",
      "regexPattern": ""
    },
    {
      "name": "calloutdetails",
      "type": "section",
      "label": "Emergency Details",
      "fields": [
        {
          "name": "siteaddress",
          "type": "textarea",
          "label": "Site Address",
          "dataType": "text",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": true,
          "placeholder": "Emergency site address",
          "errorMessage": "Site address is required",
          "regexPattern": ""
        },
        {
          "name": "problemstatement",
          "type": "textarea",
          "label": "Problem Statement",
          "dataType": "text",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": true,
          "placeholder": "Describe the emergency",
          "errorMessage": "Problem statement is required",
          "regexPattern": ""
        },
        {
          "name": "dispatchtime",
          "type": "time",
          "label": "Dispatch Time",
          "dataType": "timestamp",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": true,
          "placeholder": "Dispatch Time",
          "errorMessage": "Dispatch time is required",
          "regexPattern": ""
        }
      ],
      "dataType": "jsonb",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": false,
      "placeholder": "Emergency Details",
      "errorMessage": "Emergency details are required",
      "regexPattern": ""
    },
    {
      "name": "assignedtechnician",
      "type": "text",
      "label": "Assigned Technician",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Technician Name",
      "errorMessage": "Technician is required",
      "regexPattern": ""
    }
  ]
}$sample_json$::jsonb, 22),
    ('service-completion-certificate', 'Service Completion Certificate', 'Certify completed work, testing, and customer acceptance.', 'task_alt', $sample_json${
  "fields": [
    {
      "name": "certificateid",
      "type": "text",
      "label": "Certificate ID",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Certificate ID",
      "errorMessage": "Certificate ID is required",
      "regexPattern": ""
    },
    {
      "name": "jobnumber",
      "type": "text",
      "label": "Job Number",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Job Number",
      "errorMessage": "Job number is required",
      "regexPattern": ""
    },
    {
      "name": "customername",
      "type": "text",
      "label": "Customer Name",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Customer Name",
      "errorMessage": "Customer name is required",
      "regexPattern": ""
    },
    {
      "name": "completiondate",
      "type": "date",
      "label": "Completion Date",
      "dataType": "date",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Completion Date",
      "errorMessage": "Completion date is required",
      "regexPattern": ""
    },
    {
      "name": "workcertification",
      "type": "section",
      "label": "Work Certification",
      "fields": [
        {
          "name": "workcompleted",
          "type": "textarea",
          "label": "Work Completed",
          "dataType": "text",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": true,
          "placeholder": "Summary of completed work",
          "errorMessage": "Work summary is required",
          "regexPattern": ""
        },
        {
          "name": "testingcompleted",
          "type": "checkbox",
          "label": "Testing Completed",
          "dataType": "boolean",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": true,
          "placeholder": "Testing Completed",
          "errorMessage": "Testing status is required",
          "regexPattern": ""
        },
        {
          "name": "outstandingitems",
          "type": "textarea",
          "label": "Outstanding Items",
          "dataType": "text",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": false,
          "placeholder": "List outstanding items",
          "errorMessage": "Outstanding items are required",
          "regexPattern": ""
        }
      ],
      "dataType": "jsonb",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": false,
      "placeholder": "Work Certification",
      "errorMessage": "Certification details are required",
      "regexPattern": ""
    },
    {
      "name": "customeracceptance",
      "type": "checkbox",
      "label": "Customer Acceptance",
      "dataType": "boolean",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Customer Acceptance",
      "errorMessage": "Customer acceptance is required",
      "regexPattern": ""
    },
    {
      "name": "technicianname",
      "type": "text",
      "label": "Technician Name",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Technician Name",
      "errorMessage": "Technician is required",
      "regexPattern": ""
    }
  ]
}$sample_json$::jsonb, 23),
    ('return-material-authorization', 'Return Material Authorization', 'Manage item returns with reason, condition, quantity, and disposition.', 'assignment_return', $sample_json${
  "fields": [
    {
      "name": "rmanumber",
      "type": "text",
      "label": "RMA Number",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "RMA Number",
      "errorMessage": "RMA number is required",
      "regexPattern": ""
    },
    {
      "name": "customername",
      "type": "text",
      "label": "Customer Name",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Customer Name",
      "errorMessage": "Customer name is required",
      "regexPattern": ""
    },
    {
      "name": "originaljob",
      "type": "text",
      "label": "Original Job / Order",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": false,
      "placeholder": "Job or order number",
      "errorMessage": "Original reference is required",
      "regexPattern": ""
    },
    {
      "name": "returnreason",
      "type": "select",
      "label": "Return Reason",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "optionItems": [
        {
          "text": "Defective",
          "value": "defective"
        },
        {
          "text": "Incorrect item",
          "value": "incorrect"
        },
        {
          "text": "Excess quantity",
          "value": "excess"
        },
        {
          "text": "Other",
          "value": "other"
        }
      ],
      "placeholder": "Select reason",
      "errorMessage": "Return reason is required",
      "regexPattern": ""
    },
    {
      "name": "returnitems",
      "type": "repeater",
      "label": "Return Items",
      "fields": [
        {
          "name": "itemnumber",
          "type": "text",
          "label": "Item / Serial Number",
          "dataType": "varchar",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": true,
          "placeholder": "Item number",
          "errorMessage": "Item number is required",
          "regexPattern": ""
        },
        {
          "name": "quantity",
          "type": "number",
          "label": "Quantity",
          "dataType": "integer",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": true,
          "placeholder": "Quantity",
          "errorMessage": "Quantity is required",
          "regexPattern": ""
        },
        {
          "name": "conditionnotes",
          "type": "textarea",
          "label": "Condition Notes",
          "dataType": "text",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": true,
          "placeholder": "Describe item condition",
          "errorMessage": "Condition notes are required",
          "regexPattern": ""
        }
      ],
      "dataType": "jsonb",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Return Items",
      "errorMessage": "Return items are required",
      "regexPattern": ""
    },
    {
      "name": "disposition",
      "type": "select",
      "label": "Requested Disposition",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "optionItems": [
        {
          "text": "Repair",
          "value": "repair"
        },
        {
          "text": "Replace",
          "value": "replace"
        },
        {
          "text": "Credit",
          "value": "credit"
        }
      ],
      "placeholder": "Select disposition",
      "errorMessage": "Disposition is required",
      "regexPattern": ""
    }
  ]
}$sample_json$::jsonb, 24),
    ('customer-onboarding', 'Customer Onboarding', 'Set up a service account with primary contact, service address, and terms.', 'person_add', $sample_json${
  "fields": [
    {
      "name": "accountnumber",
      "type": "text",
      "label": "Account Number",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Account Number",
      "errorMessage": "Account number is required",
      "regexPattern": ""
    },
    {
      "name": "organizationname",
      "type": "text",
      "label": "Organization Name",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Organization Name",
      "errorMessage": "Organization name is required",
      "regexPattern": ""
    },
    {
      "name": "primarycontact",
      "type": "text",
      "label": "Primary Contact",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Contact Name",
      "errorMessage": "Primary contact is required",
      "regexPattern": ""
    },
    {
      "name": "contactemail",
      "type": "email",
      "label": "Contact Email",
      "dataType": "varchar",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "name@example.com",
      "errorMessage": "Valid contact email is required",
      "regexPattern": ""
    },
    {
      "name": "onboardingdetails",
      "type": "section",
      "label": "Account Setup",
      "fields": [
        {
          "name": "serviceaddress",
          "type": "textarea",
          "label": "Service Address",
          "dataType": "text",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": true,
          "placeholder": "Service address",
          "errorMessage": "Service address is required",
          "regexPattern": ""
        },
        {
          "name": "accounttype",
          "type": "select",
          "label": "Account Type",
          "dataType": "varchar",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": true,
          "optionItems": [
            {
              "text": "Residential",
              "value": "residential"
            },
            {
              "text": "Commercial",
              "value": "commercial"
            },
            {
              "text": "Government",
              "value": "government"
            }
          ],
          "placeholder": "Select account type",
          "errorMessage": "Account type is required",
          "regexPattern": ""
        },
        {
          "name": "startdate",
          "type": "date",
          "label": "Service Start Date",
          "dataType": "date",
          "isEnable": true,
          "fieldLock": false,
          "isVisible": true,
          "controlCss": "form-control",
          "isRequired": true,
          "placeholder": "Start Date",
          "errorMessage": "Start date is required",
          "regexPattern": ""
        }
      ],
      "dataType": "jsonb",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": false,
      "placeholder": "Account Setup",
      "errorMessage": "Account setup is required",
      "regexPattern": ""
    },
    {
      "name": "termsaccepted",
      "type": "checkbox",
      "label": "Service Terms Accepted",
      "dataType": "boolean",
      "isEnable": true,
      "fieldLock": false,
      "isVisible": true,
      "controlCss": "form-control",
      "isRequired": true,
      "placeholder": "Terms Accepted",
      "errorMessage": "Terms acceptance is required",
      "regexPattern": ""
    }
  ]
}$sample_json$::jsonb, 25)
ON CONFLICT (form_code) DO UPDATE SET
    name = EXCLUDED.name,
    description = EXCLUDED.description,
    icon = EXCLUDED.icon,
    schema_json = EXCLUDED.schema_json,
    sort_order = EXCLUDED.sort_order,
    is_active = TRUE,
    updated_at = CURRENT_TIMESTAMP;

COMMIT;
