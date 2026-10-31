CREATE PROCEDURE [dbo].[GetTableColumnsInfo]

    @TableName NVARCHAR(128) = null,

	@FormCode NVARCHAR(128)= null

AS

BEGIN

    SET NOCOUNT ON;



    DECLARE @sql NVARCHAR(MAX);


	---- Check if @TableName contains spaces
	--IF CHARINDEX(' ', @TableName) > 0  
	--BEGIN
	--		DECLARE @ClientFormName VARCHAR(MAX) = @TableName;

	--		SET @TableName = CONCAT('', REPLACE(@TableName, ' ', ''));



			
	--END



	SET @TableName = (Select FormName from FormCSS where FormCode = @FormCode)

		



    SET @sql = 'select  ORDINAL_POSITION,COLUMN_NAME, DATA_TYPE, 

			    FFI.[IsEnable], 

				FFI.[IsVisible],

				FFI.[Label],

				FFI.PlaceHolder,

				FFI.ControlType, 

			    FFI.RegxPattern,

				FFI.ControlCSS,

				FFI.AttachedTable,

				FFI.AttachedColumn,

				FFI.IsRequired,

				FFI.LoadDataInDropdown,

				FFI.PositionInForm,

				FFI.DataFormat,

				FFI.FieldLock,

				FFI.Field9,

				FFI.Field10,

				FFI.ClientFormName, 

				FFI.ErrorMessage,

				FFI.AttachedColumnNamesForValues,

				VPI.[patternType],

				FFI.RecordId

				from INFORMATION_SCHEMA.COLUMNS ISC 

			    Left join FormFieldsInformation FFI on FFI.FieldName = ISC.COLUMN_NAME and ISC.TABLE_NAME= FFI.TableName

				Left join ValidationPatterns VPI on VPI.[pattern] = FFI.regxPattern

				 where ISC.TABLE_NAME =  @TableName order by PositionInForm asc';

    /* SELECT 

            c.COLUMN_NAME,

            c.DATA_TYPE,

            CASE WHEN k.COLUMN_NAME IS NULL THEN 0 ELSE 1 END AS IS_FOREIGN_KEY,

            fk.CONSTRAINT_NAME AS FOREIGN_KEY_CONSTRAINT_NAME,

            fk.TABLE_NAME AS REFERENCED_TABLE,

            fk.COLUMN_NAME AS REFERENCED_COLUMN

        FROM 

            INFORMATION_SCHEMA.COLUMNS c

        LEFT JOIN 

            (

                SELECT 

                    cu.COLUMN_NAME,

                    rc.CONSTRAINT_NAME,

                    rc.TABLE_NAME,

                    rc.COLUMN_NAME AS REFERENCED_COLUMN

                FROM 

                    INFORMATION_SCHEMA.CONSTRAINT_COLUMN_USAGE cu

                JOIN 

                    INFORMATION_SCHEMA.REFERENTIAL_CONSTRAINTS rc ON cu.CONSTRAINT_NAME = rc.CONSTRAINT_NAME

            ) fk ON c.COLUMN_NAME = fk.COLUMN_NAME AND c.TABLE_NAME = fk.TABLE_NAME

        WHERE 

            c.TABLE_NAME like ''Users'';

    ';*/



    EXEC sp_executesql @sql, N'@TableName NVARCHAR(MAX)', @TableName;



END



--select  ORDINAL_POSITION,COLUMN_NAME, DATA_TYPE, 

--			    FFI.[enable], FFI.Visible,FFI.[Label],FFI.PlaceHolder,FFI.ControlType,

--			    FFI.RegxPattern from INFORMATION_SCHEMA.COLUMNS ISC WITH (NOLOCK)

--			    join FormFieldsInformation FFI on FFI.FieldName = ISC.COLUMN_NAME

--				 where ISC.TABLE_NAME = 'ShriGanesh'



--select * from FormFieldsInformation





--[{"tableName":"UsersForm","columnName":"FirstName"}]
GO

