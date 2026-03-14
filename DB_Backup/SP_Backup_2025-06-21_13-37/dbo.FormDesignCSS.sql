CREATE PROCEDURE [dbo].[FormDesignCSS]

    @TableName NVARCHAR(128)

AS

BEGIN

    SET NOCOUNT ON;



    DECLARE @sql NVARCHAR(MAX);



	
	SET @TableName = (Select FormName from FormCSS where ClientFormName= @TableName);
	--	   -- Handle table name formatting
	--	SET @TableName = REPLACE(@TableName, ' ', '');



	--IF CHARINDEX(' ', @TableName) > 0
 --       BEGIN
 --           -- Replace spaces with empty string and concatenate with 'FormData'
 --           SET @TableName = CONCAT('', REPLACE(@TableName, ' ', ''));
 --       END
 --       ELSE
 --       BEGIN
 -
-           -- Just concatenate with 'FormData' if no space is found
 --           SET @TableName = CONCAT('', @TableName);
 --       END



		DECLARE @GetCSS int = (Select Top 1 Id from FormCSS where FormName = @TableName order by id desc)

		IF @GetCSS = 0 or @GetCSS is null

		BEGIN

		   SET @TableName = 'Default';

		END



    --SET @sql = 'Select FieldNumber,	FieldName,	FieldDataType,	[Label],	IsEnable,	IsVisible,	InGridView from FormFieldsInformation where TableName =''' +@TableName+ '''';



	SET @sql = 'Select Top 1 * from FormCSS where FormName =''' +@TableName+ '''' + ' Order by id desc';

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



    EXEC sp_executesql @sql, N'@TableName NVARCHAR(max)', @TableName;



END



--select  ORDINAL_POSITION,COLUMN_NAME, DATA_TYPE, 

--			    FFI.[enable], FFI.Visible,FFI.[Label],FFI.PlaceHolder,FFI.ControlType,

--			    FFI.RegxPattern from INFORMATION_SCHEMA.COLUMNS ISC WITH (NOLOCK)

--			    join FormFieldsInformation FFI on FFI.FieldName = ISC.COLUMN_NAME

--				 where ISC.TABLE_NAME = 'ShriGanesh'





    --EXEC [dbo].[FormDesignCSS] 'ApplicationRoles'
GO

