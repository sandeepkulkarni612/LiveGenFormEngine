CREATE PROCEDURE [dbo].[GetAllBaseTables]

AS

BEGIN

    -- Set NOCOUNT ON to prevent extra result sets from interfering with SELECT statements.

    SET NOCOUNT ON;



    -- Query to retrieve all user-defined tables

 SELECT 

    IST.TABLE_SCHEMA,

    IST.TABLE_NAME,

    FFI.ClientFormName

FROM 

    INFORMATION_SCHEMA.TABLES IST

LEFT JOIN 

    FormFieldsInformation FFI ON FFI.TableName = IST.TABLE_NAME

    WHERE 

        TABLE_TYPE = 'BASE TABLE' and TABLE_NAME not in ('FormFieldsInformation','DataType','example_table','FormControls',

			'ValidationPatterns','FormGridTableInfo','FormCSS') and FFI.FieldName like 'ID'

    ORDER BY 

        TABLE_SCHEMA, 

        TABLE_NAME;

END;
GO

