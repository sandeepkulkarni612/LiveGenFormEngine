CREATE PROCEDURE [dbo].[ListOfAllFormNamesForSettings]

AS

BEGIN

    -- Set NOCOUNT ON to prevent extra result sets from interfering with SELECT statements.

    SET NOCOUNT ON;



    -- Query to retrieve all user-defined tables

 SELECT 



	FFI.Icon,	

	IST.TABLE_NAME as TableName,

    FFI.FormName,

	FFI.ClientFormName	,

	FFI.FormActive,	

	FFI.RoleName,

	FFI.FormCode

 --   IST.TABLE_SCHEMA,

  

	--FFI.Icon,	

	



FROM 

    INFORMATION_SCHEMA.TABLES IST

LEFT JOIN 

    FormCSS FFI ON FFI.FormName = IST.TABLE_NAME 

    WHERE 

        TABLE_TYPE = 'BASE TABLE' and TABLE_NAME not in 

		('Client','ClientForms','DataType','EmailJobs','example_table','FormControls','FormCSS','FormFieldsInformation','FormGridTableInfo','ImagesData','LoginUsingEmailOTP','UserRegistration','ValidationPatterns')

		and FFI.FormName is not null 

    ORDER BY 

        TABLE_NAME;

END;
GO

