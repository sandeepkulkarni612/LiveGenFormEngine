CREATE PROCEDURE [dbo].[ValueDependentDyanmicJsonForm]

    @TableName NVARCHAR(128),

	@JsonOutput NVARCHAR(MAX)  OUTPUT -- New output parameter for JSON data

	

AS

BEGIN

    SET NOCOUNT ON;

	
		   -- Handle table name formatting
	SET @TableName = CONCAT('', REPLACE(@TableName, ' ', ''));



    --DECLARE @TableName NVARCHAR(MAX) = 'AddNewGenderType';



		DECLARE @TempTable TABLE (

		    id INT PRIMARY KEY IDENTITY(1, 1),

		    FieldName NVARCHAR(MAX),

		    FieldJSON NVARCHAR(MAX)

		);

		

		-- Insert data into temporary table

		INSERT INTO @TempTable (FieldName, FieldJSON)

		SELECT 

		    FieldName,

		    (

		        SELECT 

		            FieldName AS [controlName],

		            ControlType AS [type],

		            Label AS [label],

		            IsRequired AS [isRequired],

					concat('Enter ', placeHolder) AS [placeholder],

		            ErrorMessage AS [errorMessage],

		            IsEnable AS [isEnabled],

		            IsVisible AS [isVisible],

		            RegxPattern AS [pattern],

		            ErrorMessage AS [patternErrorMessage]

		        FOR JSON PATH, WITHOUT_ARRAY_WRAPPER

		    ) AS [FieldJSON]

		FROM 

		    FormFieldsInformation

		WHERE 

		    TableName = @TableName;

		

		-- Initialize variables for JSON construction

		DECLARE @MainJSON NVARCHAR(MAX) = '';

		DECLARE @Counter INT = 1;

		DECLARE @MaxID INT = (SELECT MAX(id) FROM @TempTable);

		

		-- Build the JSON dynamically

		SET @MainJSON = '{ "form": {';

		--SET @MainJSON = '{ "' + @TableName + '": {';

		WHILE (@Counter <= @MaxID)

		BEGIN

		    DECLARE @FieldName NVARCHAR(MAX) = (SELECT FieldName FROM @TempTable WHERE id = @Counter);

		    DECLARE @FieldJSON NVARCHAR(MAX) = (SELECT FieldJSON FROM @TempTable WHERE id = @Counter);

		

		    -- Append each field to the main JSON

		    SET @MainJSON = @MainJSON + '"' + @FieldName + '": ' + @FieldJSON;

		

		    -- Add a comma if not the last item

		    IF @Counter < @MaxID

		        SET @MainJSON = @MainJSON + ', ';

		

		    SET @Counter = @Counter + 1;

		END

		

		-- Close the JSON object

		SET @MainJSON = @MainJSON + '} }';

		

		-- Print the final JSON

		PRINT @MainJSON;



		SET @JsonOutput = @MainJSON

		



    --EXEC sp_executesql @sql, N'@TableName NVARCHAR(max)', ;



END



--select  ORDINAL_POSITION,COLUMN_NAME, DATA_TYPE, 

--			    FFI.[enable], FFI.Visible,FFI.[Label],FFI.PlaceHolder,FFI.ControlType,

--			    FFI.RegxPattern from INFORMATION_SCHEMA.COLUMNS ISC WITH (NOLOCK)

--			    join FormFieldsInformation FFI on FFI.FieldName = ISC.COLUMN_NAME

--				 where ISC.TABLE_NAME = 'ShriGanesh'





--EXEC [dbo].[ValueDependentDyanmicJsonForm] 'AddNewGenderType',''
GO

