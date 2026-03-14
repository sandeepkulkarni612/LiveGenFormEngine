CREATE PROCEDURE GetDropdownOrRadioButtonOptionValues

    @FieldName NVARCHAR(100),

    @Result NVARCHAR(MAX) OUTPUT

AS

BEGIN

    SET NOCOUNT ON;



    DECLARE @InputString NVARCHAR(MAX);

    DECLARE @BeforeDot NVARCHAR(100);

    DECLARE @AfterDot NVARCHAR(100);

    DECLARE @SQL NVARCHAR(MAX);

    DECLARE @TempResult NVARCHAR(MAX);



    -- Get the value of LoadDataInDropdown for the given FieldName

    SELECT @InputString = LoadDataInDropdown 

    FROM FormFieldsInformation 

    WHERE FieldName = @FieldName;



    -- Check if @InputString contains a dot

    IF CHARINDEX('.', @InputString) > 0

    BEGIN

        -- Extract part before the dot (table name)

        SET @BeforeDot = SUBSTRING(@InputString, 1, CHARINDEX('.', @InputString) - 1);

        

        -- Extract part after the dot (column name)

        SET @AfterDot = SUBSTRING(@InputString, CHARINDEX('.', @InputString) + 1, LEN(@InputString));



        -- Properly format table and column names

        SET @BeforeDot = QUOTENAME(@BeforeDot);  -- Add brackets around the table name

        SET @AfterDot = QUOTENAME(@AfterDot);    -- Add brackets around the column name



        -- Build dynamic query to fetch data

        SET @SQL = N'SELECT STRING_AGG(CONCAT(''"'', ' + @AfterDot + N', ''"''), '','') AS Result FROM ' + @BeforeDot;



        -- Execute the dynamic SQL and store result in @TempResult

        EXEC sp_executesql @SQL, N'@TempResult NVARCHAR(MAX) OUTPUT', @TempResult OUTPUT;



        -- Add the brackets to the result after execution

        SET @Result = CONCAT('[', @TempResult, ']');

    END

    ELSE

    BEGIN

        -- If the input string does not contain a dot

        SET @Result = 'Input string does not contain a dot.';

    END;



    -- No need for RETURN here, as @Result is the output parameter.

END;

GO

