CREATE PROCEDURE [dbo].[SP_FormFieldSettings]

    @ExecuteSection NVARCHAR(MAX) = NULL,

	@FormName NVARCHAR(MAX) = NULL,

	@RecordId  NVARCHAR(MAX) = NULL

AS

BEGIN

    SET NOCOUNT ON;

	
	 -- Handle table name formatting
	--SET @TableName = REPLACE(@TableName, ' ', '');



	IF(@ExecuteSection = 'FormFieldInformation')

	BEGIN

            --SET @TableName = CONCAT('', REPLACE(@TableName, ' ', ''));



			DECLARE @sql NVARCHAR(MAX);



			SET @sql = 'Select *  from [FormFieldsInformation] where TableName =''' +@FormName+ '''';



			EXEC sp_executesql @sql, N'@FormName NVARCHAR(max)', @FormName;

	END





	IF(@ExecuteSection = 'ListOfAllFormNames')

	BEGIN

	   

	      -- Query to retrieve all user-defined tables

		 SELECT 

			FFI.Icon,	

			IST.TABLE_NAME as TableName,

		    FFI.FormName,

			FFI.ClientFormName	,

			FFI.FormActive,	

			FFI.RoleName,

			FFI.FormCode

		FROM 

		    INFORMATION_SCHEMA.TABLES IST

		LEFT JOIN 

		    FormCSS FFI ON FFI.FormName = IST.TABLE_NAME 

		    WHERE 

		        TABLE_TYPE = 'BASE TABLE' and TABLE_NAME not in 

				('Client','ClientForms','DataType','EmailJobs','example_table',

				'FormControls','FormCSS','FormFieldsInformation','FormGridTableInfo',

				'ImagesData','LoginUsingEmailOTP','UserRegistration','ValidationPatterns')

				and FFI.FormName is not null 

		    ORDER BY 

		        TABLE_NAME;



	END

END;





GO

