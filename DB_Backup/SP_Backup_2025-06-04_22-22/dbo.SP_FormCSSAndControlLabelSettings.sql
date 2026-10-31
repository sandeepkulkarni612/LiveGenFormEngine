CREATE PROCEDURE [dbo].[SP_FormCSSAndControlLabelSettings]

    @ExecuteSection NVARCHAR(MAX) = NULL,

	@FormName NVARCHAR(MAX) = NULL,

	@FormCode NVARCHAR(MAX) = NULL,

	@RecordId  NVARCHAR(MAX) = NULL

AS

BEGIN

    SET NOCOUNT ON;

	
	 -- Handle table name formatting
	--SET @TableName = REPLACE(@TableName, ' ', '');



	IF(@ExecuteSection = 'FormDesignCSSAndControlLabels')

	BEGIN          

		

		DECLARE @sql NVARCHAR(MAX);

		
		SET @FormName = (Select FormName from FormCSS where FormCode= @FormCode);
		

			DECLARE @GetCSS int = (Select Top 1 Id from FormCSS where FormCode = @FormCode order by id desc)

			IF @GetCSS = 0 or @GetCSS is null

			BEGIN

			   SET @FormName = 'Default';

			END		



		SET @sql = 'Select Top 1 * from FormCSS where FormCode =''' +@FormCode+ '''' + ' Order by id desc';

  

		EXEC sp_executesql @sql, N'@FormCode NVARCHAR(max)', @FormCode;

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

