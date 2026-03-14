CREATE PROCEDURE [dbo].[ValueDependentDyanmicJsonForm2]

    @TableName NVARCHAR(128),

	@JsonOutput TEXT  OUTPUT -- New output parameter for JSON data

	

AS

BEGIN

    SET NOCOUNT ON;

	
		   -- Handle table name formatting
	SET @TableName = CONCAT('', REPLACE(@TableName, ' ', ''));



DECLARE @FormName VARCHAR(MAX) = @TableName;



	DECLARE @MainJSON NVARCHAR(MAX) = '';



		-- Build the JSON dynamically

		SET @MainJSON = '{ "form": {';



-- Ensure the temp table does not exist before creation

IF OBJECT_ID('tempdb..#tempDropdownData') IS NOT NULL

    DROP TABLE #tempDropdownData;



-- Create temporary table

CREATE TABLE #tempDropdownData (

    Id INT IDENTITY(1,1),

    FieldName VARCHAR(255), 

    TableName VARCHAR(255), 

    ColumnName VARCHAR(255),

    ControlType VARCHAR(255),

    IsEnabled BIT,

    IsVisible BIT,

    PlaceHolder VARCHAR(255),

    RegxPattern VARCHAR(255),

    ErrorMessage VARCHAR(255),

    ControlCSS VARCHAR(255),

    IsRequired BIT,

    LoadDataInDropdown VARCHAR(255),

    PositionInForm VARCHAR(255)

);



-- Insert data into temp table

INSERT INTO #tempDropdownData (

    FieldName, TableName, ColumnName, ControlType,

    IsEnabled, IsVisible, PlaceHolder, RegxPattern, ErrorMessage,

    ControlCSS, IsRequired, LoadDataInDropdown, PositionInForm

)

SELECT 

    FieldName,

    CASE 

        WHEN CHARINDEX('.', LoadDataInDropdown) > 0 

        THEN LEFT(LoadDataInDropdown, CHARINDEX('.', LoadDataInDropdown) - 1) 

        ELSE NULL 

    END AS TableName,

    CASE 

        WHEN CHARINDEX('.', LoadDataInDropdown) > 0 

        THEN RIGHT(LoadDataInDropdown, LEN(LoadDataInDropdown) - CHARINDEX('.', LoadDataInDropdown)) 

        ELSE NULL 

    END AS ColumnName,

    ControlType,

    IsEnable, 

    IsVisible, 

    PlaceHolder, 

    RegxPattern, 

    ErrorMessage,

    ControlCSS,  

    IsRequired, 

    LoadDataInDropdown, 

    PositionInForm

FROM FormFieldsInformation 

WHERE TableName = @FormName;



-- Debugging: Check the inserted data

SELECT * FROM #tempDropdownData;



DECLARE @MaxValue INT = ISNULL((SELECT MAX(Id) FROM #tempDropdownData), 0);

DECLARE @Counter INT = 1;

DECLARE @SQLQuery NVARCHAR(MAX);

DECLARE @DropdownOptions NVARCHAR(MAX);



-- Loop through all records in the temp table

WHILE @Counter <= @MaxValue

BEGIN

    DECLARE @TempStr NVARCHAR(MAX) = '';

    

    DECLARE @GetTableName NVARCHAR(255) = (SELECT TableName FROM #tempDropdownData WHERE Id = @Counter);

    DECLARE @GetColumnName NVARCHAR(255) = (SELECT ColumnName FROM #tempDropdownData WHERE Id = @Counter);

    DECLARE @ControlType NVARCHAR(255) = (SELECT ControlType FROM #tempDropdownData WHERE Id = @Counter);

    DECLARE @FieldName NVARCHAR(255) = (SELECT FieldName FROM #tempDropdownData WHERE Id = @Counter);

    DECLARE @IsEnabled NVARCHAR(5) = (SELECT CASE WHEN IsEnabled = 1 THEN 'true' ELSE 'false' END FROM #tempDropdownData WHERE Id = @Counter);

    DECLARE @IsVisible NVARCHAR(5) = (SELECT CASE WHEN IsVisible = 1 THEN 'true' ELSE 'false' END FROM #tempDropdownData WHERE Id = @Counter);

    DECLARE @IsRequired NVARCHAR(5) = (SELECT CASE WHEN IsRequired = 1 THEN 'true' ELSE 'false' END FROM #tempDropdownData WHERE Id = @Counter);

    DECLARE @PlaceHolder NVARCHAR(255) = (SELECT ISNULL(PlaceHolder, '') FROM #tempDropdownData WHERE Id = @Counter);

    DECLARE @RegxPattern NVARCHAR(255) = (SELECT ISNULL(RegxPattern, '') FROM #tempDropdownData WHERE Id = @Counter);

    DECLARE @ErrorMessage NVARCHAR(255) = (SELECT ISNULL(ErrorMessage, '') FROM #tempDropdownData WHERE Id = @Counter);

    DECLARE @ControlCSS NVARCHAR(255) = (SELECT ISNULL(ControlCSS, '') FROM #tempDropdownData WHERE Id = @Counter);



    -- Create JSON output for different control types

    IF @ControlType IN ('mat-input', 'date-picker', 'time-picker', 'mat-checkbox', 'mat-date-picker')

    BEGIN

        SET @TempStr =

            '"' + @FieldName + '": { ' +

                '"controlName": "' + @FieldName + '",' +

                '"type": "' + @ControlType + '",' +

                '"label": "' + @FieldName + '",' +

                '"isRequired": "' + @IsRequired + '",' +

                '"placeholder": "' + @PlaceHolder + '",' +

                '"isEnabled": "' + @IsEnabled + '",' +

                '"isVisible": "' + @IsVisible + '",' +

              --  '"pattern": "' + REPLACE(CAST(@RegxPattern AS VARCHAR(MAX)), ' ', '\\s') + '",' +

                '"patternErrorMessage": "' + @ErrorMessage + '"' +

            ' },';

    END



    -- Handle dropdown and radio button selections dynamically

    IF @ControlType IN ('mat-select', 'mat-radio-button')

    BEGIN

        -- Reset dropdown options

        SET @DropdownOptions = '[]';



       IF @GetColumnName IS NOT NULL AND @GetTableName IS NOT NULL

			BEGIN

			 SET @SQLQuery = 'SELECT @Result = STRING_AGG('+ QUOTENAME(@GetColumnName)+','','') FROM '+@GetTableName+'' 

			

			    -- Execute the SQL and store the result in @DropdownOptions

			    EXEC sp_executesql @SQLQuery, N'@Result NVARCHAR(MAX) OUTPUT', @DropdownOptions OUTPUT;



				DECLARE @remDoubleQuote VARCHAR(MAX) = @DropdownOptions;



				-- Split the string by commas and clean up empty values or invalid parts
					WITH StringParts AS (
					    SELECT value   FROM STRING_SPLIT(@DropdownOptions, ',')  WHERE value <> ''
					)
					-- Aggregate the cleaned-up values back into the desire
d format
				SELECT @DropdownOptions = '[' + STRING_AGG('"' + TRIM(value) + '"', ',') + ']' FROM StringParts;	



--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------

	

				--	print @DropdownOptions



				--		print @remDoubleQuote

 



							IF OBJECT_ID('tempdb..#ChildForm') IS NOT NULL

							       DROP TABLE #ChildForm;



							   -- Create the temporary table to hold the dropdown options

							   CREATE TABLE #ChildForm (RowCounter INT PRIMARY KEY IDENTITY(1,1), OptionValue VARCHAR(MAX));



							   -- Insert dropdown options into the temporary table

							   INSERT INTO #ChildForm (OptionValue)

							   SELECT value 

							   FROM STRING_SPLIT(@remDoubleQuote, ',') 

							   WHERE value <> '';





							   DECLARE @MaxValue2 INT = ISNULL((SELECT MAX(RowCounter) FROM #ChildForm), 0);

							   DECLARE @Counter2 INT = 1;

							   DECLARE @DependentJson NVARCHAR(MAX) = '';



							   -- Loop through all records in the temp table

							   WHILE @Counter2 <= @MaxValue2

							   BEGIN

							       DECLARE @TempStr2 NVARCHAR(MAX) = '';

							       DECLARE @ValueOptionName NVARCHAR(255) = (SELECT OptionValue FROM #ChildForm WHERE RowCounter = @Counter2);



							       -- Fetch values from FormFieldsInformation for each ChildFormName

							       --DECLARE @ControlType NVARCHAR(255) = (SELECT ControlType FROM FormFieldsInformation WHERE TableName = @ChildFormName);

							       --DECLARE @IsEnabled NVARCHAR(5) = (SELECT CASE WHEN IsEnable = 1 THEN 'true' ELSE 'false' END FROM FormFieldsInformation WHERE TableName = @ChildFormName);

							       --DECLARE @IsVisible NVARCHAR(5) = (SELECT CASE WHEN IsVisible = 1 THEN 'true' ELSE 'false' END FROM FormFieldsInformation WHERE TableName = @ChildFormName);

							       --DECLARE @IsRequired NVARCHAR(5) = (SELECT CASE WHEN IsRequired = 1 THEN 'true' ELSE 'false' END FROM FormFieldsInformation WHERE TableName = @ChildFormName);

							       --DECLARE @RegxPattern NVARCHAR(255) = (SELECT ISNULL(RegxPattern, '') FROM FormFieldsInformation WHERE TableName = @ChildFormName);

							       --DECLARE @ErrorMessage NVARCHAR(255) = (SELECT ISNULL(ErrorMessage, '') FROM FormFieldsInformation WHERE TableName = @ChildFormName);



							       --SET @TempStr =

							       --    '"' + @ValueOptionName + '": { "childForm": {"' + @ValueOptionName + 'Field" : {' +

							       --    '"controlName": "' + @ValueOptionName + 'Field",' +

							       --    '"type": "' + @ControlType + '",' +

							       --    '"label": "' + @ValueOptionName + '",' +

							       --    '"isRequired": "' + @IsRequired + '",' +

							       --    '"placeholder": "' + @ValueOptionName + '",' +

							       --    '"isEnabled": "' + @IsEnabled + '",' +

							       --    '"isVisible": "' + @IsVisible + '",' +

							       --    '"pattern": "' + @RegxPattern + '",' +

							       --    '"patternErrorMessage": "' + @ErrorMessage + '"' +

							       --    '} }}';



									    SET @TempStr2 =

							           '"' + @ValueOptionName + '": { "childForm": {"' + @ValueOptionName + 'Field" : {' +

							           '"controlName": "' + @ValueOptionName + 'Field",' +

							           '"type": "mat-input",' +

							           '"label": "' + @ValueOptionName + '",' +

							           '"isRequired": "true",' +

							           '"placeholder": "' + @ValueOptionName + '",' +

							           '"isEnabled": "true",' +

							           '"isVisible": "true",' +

							       --    '"pattern": "' + @RegxPattern + '",' +

							           '"patternErrorMessage": "' + @ErrorMessage + '"' +

							           '} }}';



							       IF @Counter2 < @MaxValue2

							           SET @DependentJson = CONCAT(@DependentJson, @TempStr2, ',');

							       ELSE

							           SET @DependentJson = CONCAT(@DependentJson, @TempStr2);



							       SET @Counter2 = @Counter2 + 1;

							   END



							   SET @DependentJson = '"dependent":{' + @DependentJson + '}';



						--		PRINT @DependentJson





-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------



			END





        -- Build the JSON string with the fetched dropdown options

        SET @TempStr =

            '"' + @FieldName + '": { ' +

                '"controlName": "' + @FieldName + '",' +

                '"type": "' + @ControlType + '",' +

                '"label": "' + @FieldName + '",' +               

                '"isRequired": "' + @IsRequired + '",' +

                '"placeholder": "' + @PlaceHolder + '",' +

                '"isEnabled": "' + @IsEnabled + '",' +

                '"isVisible": "' + @IsVisible + '",' +

               -- '"pattern": "' + REPLACE(CAST(@RegxPattern AS VARCHAR(MAX)), ' ', '\\s') + '",' +

                '"patternErrorMessage": "' + @ErrorMessage + '",' +

				 '"options": ' + ISNULL(@DropdownOptions, '[]') + ',' +

				 @DependentJson +

            ' },';

    END



	 -- Insert JSON into the table
    INSERT INTO GeneratedFormsJSON (FormName, JsonOutput) VALUES (@FormName, @TempStr);





	--SET @MainJSON = Concat(@MainJSON,@TempStr);



  --  PRINT @TempStr;

    SET @Counter = @Counter + 1;

END;



-- Close the JSON object

		SET @MainJSON = LEFT(@MainJSON, LEN(@MainJSON) - 1); 

		SET @MainJSON = @MainJSON + '} }';

		

		-- Print the final JSON

		PRINT @MainJSON;



		SET @JsonOutput = @MainJSON



		

	Select * from GeneratedFormsJSON

END









EXEC [dbo].[ValueDependentDyanmicJsonForm2] 'Waiters' ,''

GO

