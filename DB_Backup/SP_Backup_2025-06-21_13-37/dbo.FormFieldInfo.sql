CREATE PROCEDURE [dbo].[FormFieldInfo]

    @TableName NVARCHAR(128)

	

AS

BEGIN

    SET NOCOUNT ON;



	
		   -- Handle table name formatting
	 SET @TableName = CONCAT('', REPLACE(@TableName, ' ', ''));



    DECLARE @sql NVARCHAR(MAX);





    --SET @sql = 'Select FieldNumber,	FieldName,	FieldDataType,	[Label],	IsEnable,	IsVisible,	InGridView from FormFieldsInformation where TableName =''' +@TableName+ '''';



	SET @sql = 'Select *  from [FormFieldsInformation] where TableName =''' +@TableName+ '''';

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
GO

