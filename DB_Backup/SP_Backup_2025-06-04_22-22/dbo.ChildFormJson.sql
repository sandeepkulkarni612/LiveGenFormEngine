CREATE PROCEDURE ChildFormJson

    @DropdownOptions VARCHAR(MAX),

    @ChildFormName VARCHAR(MAX),

    @FinalJson NVARCHAR(MAX) OUTPUT

AS

BEGIN

    SET NOCOUNT ON;



    -- Ensure the temp table does not exist before creation

    IF OBJECT_ID('tempdb..#ChildForm') IS NOT NULL

        DROP TABLE #ChildForm;



    -- Create the temporary table to hold the dropdown options

    CREATE TABLE #ChildForm (RowCounter INT PRIMARY KEY IDENTITY(1,1), OptionValue VARCHAR(MAX));



    -- Insert dropdown options into the temporary table

    INSERT INTO #ChildForm (OptionValue)

    SELECT value 

    FROM STRING_SPLIT(@DropdownOptions, ',') 

    WHERE value <> '';



    DECLARE @MaxValue INT = ISNULL((SELECT MAX(RowCounter) FROM #ChildForm), 0);

    DECLARE @Counter INT = 1;

    SET @FinalJson = '';



    -- Loop through all records in the temp table

    WHILE @Counter <= @MaxValue

    BEGIN

        DECLARE @TempStr NVARCHAR(MAX) = '';

        DECLARE @ValueOptionName NVARCHAR(255) = (SELECT OptionValue FROM #ChildForm WHERE RowCounter = @Counter);



        -- Fetch values from FormFieldsInformation for each ChildFormName

        DECLARE @ControlType NVARCHAR(255) = (SELECT ControlType FROM FormFieldsInformation WHERE TableName = @ChildFormName);

        DECLARE @IsEnabled NVARCHAR(5) = (SELECT CASE WHEN IsEnable = 1 THEN 'true' ELSE 'false' END FROM FormFieldsInformation WHERE TableName = @ChildFormName);

        DECLARE @IsVisible NVARCHAR(5) = (SELECT CASE WHEN IsVisible = 1 THEN 'true' ELSE 'false' END FROM FormFieldsInformation WHERE TableName = @ChildFormName);

        DECLARE @IsRequired NVARCHAR(5) = (SELECT CASE WHEN IsRequired = 1 THEN 'true' ELSE 'false' END FROM FormFieldsInformation WHERE TableName = @ChildFormName);

        DECLARE @RegxPattern NVARCHAR(255) = (SELECT ISNULL(RegxPattern, '') FROM FormFieldsInformation WHERE TableName = @ChildFormName);

        DECLARE @ErrorMessage NVARCHAR(255) = (SELECT ISNULL(ErrorMessage, '') FROM FormFieldsInformation WHERE TableName = @ChildFormName);



        SET @TempStr =

            '"' + @ValueOptionName + '": { "childForm": {"' + @ValueOptionName + 'Field" : {' +

            '"controlName": "' + @ValueOptionName + 'Field",' +

            '"type": "' + @ControlType + '",' +

            '"label": "' + @ValueOptionName + '",' +

            '"isRequired": "' + @IsRequired + '",' +

            '"placeholder": "' + @ValueOptionName + '",' +

            '"isEnabled": "' + @IsEnabled + '",' +

            '"isVisible": "' + @IsVisible + '",' +

            '"pattern": "' + @RegxPattern + '",' +

            '"patternErrorMessage": "' + @ErrorMessage + '"' +

            '} }}';



        IF @Counter < @MaxValue

            SET @FinalJson = CONCAT(@FinalJson, @TempStr, ',');

        ELSE

            SET @FinalJson = CONCAT(@FinalJson, @TempStr);



        SET @Counter = @Counter + 1;

    END



    SET @FinalJson = '{"dependent":{' + @FinalJson + '}}';

	PRINT @FinalJson

END

GO

