CREATE PROCEDURE [dbo].[FormFieldInfoForMobile]

    @TableName NVARCHAR(128)

	

AS

BEGIN

    SET NOCOUNT ON;



	
		   -- Handle table name formatting
		--SET @TableName = REPLACE(@TableName, ' ', '');



    DECLARE @sql NVARCHAR(MAX);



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



			SET @TableName = (Select FormName from FormCSS where ClientFormName= @TableName);



			   IF OBJECT_ID('tempdb..#TempFormFields') IS NOT NULL

			    DROP TABLE #TempFormFields;

			

			DECLARE @TempFormFields TABLE (

			    SrNo INT PRIMARY KEY IDENTITY(1,1),

			    fieldName NVARCHAR(MAX),

			    label NVARCHAR(MAX), 

			    placeHolder NVARCHAR(MAX), 

			    options NVARCHAR(MAX), 

				dataValue NVARCHAR(MAX), 

			    controlType NVARCHAR(MAX), 

			    isRequired NVARCHAR(MAX), 

			    isVisible NVARCHAR(MAX), 

				regxPattern NVARCHAR(MAX), 

			    errorMessage NVARCHAR(MAX)

			);

			

			-- Parse JSON input for grid columns

			INSERT INTO @TempFormFields (fieldName, label, placeHolder, options,dataValue, controlType, isRequired, isVisible, regxPattern, errorMessage)

			SELECT  

			    FieldName AS fieldName,

			    Label AS label,

			    placeHolder AS placeHolder,

			    NULL AS options,

				NULL AS dataValue,

			    controlType AS controlType,

				IsRequired AS isRequired,

			    IsVisible AS isVisible,

				 regxPattern as regxPattern,

			    ErrorMessage AS errorMessage

			FROM [FormFieldsInformation]

			WHERE TableName = @TableName order by PositionInForm;

			

			DECLARE @counter INT = 1;

			DECLARE @MaxRow INT = (SELECT MAX(SrNo) FROM @TempFormFields);

			

			-- Create a temporary table to hold dropdown options

			CREATE TABLE #DropdownOptions (

			    FieldName NVARCHAR(MAX),

			    Options NVARCHAR(MAX)

			);

			

			-- Loop through all rows in the temp table

			WHILE (@counter <= @MaxRow)

			BEGIN

			    DECLARE @RowData VARCHAR(MAX) = (SELECT controlType FROM @TempFormFields WHERE SrNo = @counter);

			    

			    IF (@RowData = 'mat-select' OR @RowData = 'mat-checkbox' OR @RowData = 'mat-radio-button')

			    BEGIN

			        DECLARE @FieldName VARCHAR(MAX) = (SELECT fieldName FROM @TempFormFields WHERE SrNo = @counter);

			        DECLARE @ControlType VARCHAR(MAX) = (SELECT controlType FROM @TempFormFields WHERE SrNo = @counter);

			

			        DECLARE @Temp VARCHAR(MAX) = (SELECT LoadDataInDropdown FROM FormFieldsInformation WHERE TableName = @TableName AND FieldName = @FieldName AND ControlType = @ControlType);

			

			        -- Part before the dot

			        DECLARE @DropDownTableName NVARCHAR(100) = LEFT(@Temp, CHARINDEX('.', @Temp) - 1);

			        

			        -- Part after the dot

			        DECLARE @ColumnName NVARCHAR(100) = RIGHT(@Temp, LEN(@Temp) - CHARINDEX('.', @Temp));

			

			        -- Dynamic SQL to get the options (STRING_AGG)

			      -- Constructing the dynamic SQL query

					DECLARE @DynamicSQL NVARCHAR(MAX);

					SET @DynamicSQL = 'SELECT ''' + @FieldName + ''' AS FieldName, STRING_AGG(CONCAT(' + QUOTENAME('ID') + ', '' - '', ' + QUOTENAME(@ColumnName) + '), '','') AS Options ' +

					                  'FROM ' + QUOTENAME(@DropDownTableName);



			

			        -- Insert the options into the temporary #DropdownOptions table

			        INSERT INTO #DropdownOptions (FieldName, Options)

			        EXEC(@DynamicSQL);

			    END

			

			    -- Increment counter

			    SET @counter = @counter + 1;

			END

			

			-- Update the options in the @TempFormFields table from the #DropdownOptions table

			UPDATE tf

			SET tf.options = d.Options

			FROM @TempFormFields tf

			JOIN #DropdownOptions d ON tf.fieldName = d.FieldName;

			

			-- Final selection from the temporary table

			SELECT * FROM @TempFormFields;

			

			-- Drop the temporary #DropdownOptions table

			DROP TABLE #DropdownOptions;

			

			   -- EXEC sp_executesql @sql, N'@TableName NVARCHAR(max)', @TableName;



END



--select  ORDINAL_POSITION,COLUMN_NAME, DATA_TYPE, 

--			    FFI.[enable], FFI.Visible,FFI.[Label],FFI.PlaceHolder,FFI.ControlType,

--			    FFI.RegxPattern from INFORMATION_SCHEMA.COLUMNS ISC WITH (NOLOCK)

--			    join FormFieldsInformation FFI on FFI.FieldName = ISC.COLUMN_NAME

--				 where ISC.TABLE_NAME = 'ShriGanesh'







 --, 
 --     "label": "First Name",
 --     "placeHolder": "Enter your first name",
 --     "controlType": "Text",
 --     "isRequired": true,
 --     "errorMessage": "Please enter a valid first name"



 --EXEC [dbo].[FormFieldInfoForMobile] 'User Regis
tration'


 --columnName





 --select * from AddNewAddressType
GO

