CREATE PROCEDURE [dbo].[SP_FormGenerationDetails]

    @ExecuteSection NVARCHAR(MAX) = NULL,

	@FormCode NVARCHAR(MAX) = NULL,

	@RecordId  NVARCHAR(MAX) = NULL,

	@TableName NVARCHAR(MAX) = null,
    @FieldName NVARCHAR(MAX) = null

AS

BEGIN

    SET NOCOUNT ON;

	DECLARE @SQL NVARCHAR(MAX);
	 -- Handle table name formatting
	--SET @TableName = REPLACE(@TableName, ' ', '');

--------------------------------------------------------  GET From CSS Details ----------------------------------------------------------

	IF( @ExecuteSection = 'GetFormDesignCSSAndControlLabels')

	BEGIN



		SET @sql = 'Select Top 1 * from FormCSS where FormCode =''' +@FormCode+ '''' + ' Order by id desc';

   

		EXEC sp_executesql @sql, N'@FormCode NVARCHAR(max)', @FormCode;

	END

-------------------------------------------------------- Get Form Grid Column List -------------------------------------------------------

	IF( @ExecuteSection = 'GetFormGridColumnsInformation')

	BEGIN

		SELECT * FROM FormGridTableInfo where  FormCode = @FormCode

		AND FieldName not in ('ClientCode', 'FormCode', 'IsActive', 'IsDeleted',  'UpdatedBy', 'UpdatedAt')

		order by GridPosition asc;

	END



	IF( @ExecuteSection = 'LoadDropdownValues')

	BEGIN



		SET @SQL = 

		    'SELECT ID AS DataValue, [' + @FieldName + '] AS DataText FROM [' + @TableName + ']';		

		PRINT @SQL;

		

		EXEC sp_executesql @SQL;

	END

	



-------------------------------------------------------- Get Form Field Details ------------------------------------------------------------



	IF( @ExecuteSection = 'GetFormFieldInformation')

	BEGIN



		DECLARE @MainJSON NVARCHAR(MAX) = '';

		

		-- Build the JSON dynamically

		SET @MainJSON = '{ "form": {'; 

		

		-- Ensure the temp table does not exist before creation

		IF OBJECT_ID('tempdb..#tempDropdownData') IS NOT NULL

		    DROP TABLE #tempDropdownData;

		

		-- Create temporary table

		CREATE TABLE #tempDropdownData (

		    ID INT IDENTITY(1,1),

			FieldNumber int ,

		    ColumnName NVARCHAR(MAX), 

			FieldDataType NVARCHAR(MAX),

		    [Label] NVARCHAR(MAX),

			AttachTableName NVARCHAR(MAX), 

		    AttachColumnName NVARCHAR(MAX),

		    IsEnabled BIT,

		    IsVisible BIT,

			PlaceHolder NVARCHAR(MAX),

			RegxPattern NVARCHAR(MAX),

			ErrorMessage NVARCHAR(MAX),

			ControlType NVARCHAR(MAX),

			ControlCSS NVARCHAR(MAX),

			AttachedColumnNamesForValues NVARCHAR(MAX),

			IsRequired BIT,

			LoadDataInDropdown NVARCHAR(MAX),

			PositionInForm int,

			DataFormat NVARCHAR(MAX),

			FieldLock bit,

			Field9 NVARCHAR(MAX),

			Field10 NVARCHAR(MAX),

			RecordId NVARCHAR(MAX),

			FormCode NVARCHAR(MAX),

			FormFieldUniqueName NVARCHAR(MAX),

			FormFieldControlNo int,

		    OptionValues TEXT,

		    IsDependentForm BIT,

			DependentForm TEXT

		);

		

		-- Insert data into temp table

		INSERT INTO #tempDropdownData (

			FieldNumber ,    columnName ,	FieldDataType,    [Label],	attachTableName ,     attachColumnName,    IsEnabled,    IsVisible,	PlaceHolder ,

			RegxPattern ,	ErrorMessage ,	ControlType ,	ControlCSS ,	AttachedColumnNamesForValues ,	IsRequired ,	LoadDataInDropdown ,

			PositionInForm ,	DataFormat ,	FieldLock ,	Field9 ,	Field10,	RecordID ,	FormCode  , formFieldUniqueName, formFieldControlNo,    OptionValues, IsDependentForm,

		    DependentForm

		)

		SELECT 

			FieldNumber  ,

		    FieldName , 

			FieldDataType ,

		    [Label] ,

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

		    IsEnable ,

		    IsVisible ,

			CASE WHEN FieldDataType = 'bit' THEN FieldName ELSE Concat('Enter Your ',PlaceHolder) END, 

			RegxPattern ,

			ErrorMessage,

			ControlType ,

			ControlCSS ,

			AttachedColumnNamesForValues ,

			IsRequired ,

			LoadDataInDropdown ,

			PositionInForm ,

			DataFormat ,

			FieldLock ,

			Field9 ,

			Field10 ,

			RecordID ,

			FormCode ,

			--CONCAT(FormCode, FieldName, REPLACE(RecordId, '-', '')),

			formFieldUniqueName,

			ROW_NUMBER() OVER (PARTITION BY FormCode ORDER BY PositionInForm ASC),

		    NULL,

			NULL,

			NULL

		FROM FormFieldsInformation 

		WHERE FormCode = @FormCode order by PositionInForm ;

		

		-- Debugging: Check the inserted data

		--SELECT * FROM #tempDropdownData;

		

		DECLARE @MaxValue int = (Select MAX(ID) from #tempDropdownData Where attachTableName is null  and attachColumnName is null)

		PRINT concat('Max Value -:', @MaxValue)

		DECLARE @Counter int = 0

		DECLARE @SQLQuery NVARCHAR(MAX);

		DECLARE @DropdownOptions NVARCHAR(MAX);

		

		

		WHILE @Counter <= @MaxValue

		BEGIN

			PRINT @Counter

		   DECLARE @TempStr NVARCHAR(MAX) = '';    

		    DECLARE @GetTableName NVARCHAR(255) = (SELECT attachTableName FROM #tempDropdownData WHERE Id = @Counter + 1);

			PRINT concat('Table Name -:', @GetTableName)

		    DECLARE @GetColumnName NVARCHAR(255) = (SELECT attachColumnName FROM #tempDropdownData WHERE Id = @Counter + 1);

			PRINT concat('Column Name -:', @GetColumnName)

		

			IF( @GetTableName is not NULL AND @GetColumnName IS NOT NULL)

			BEGIN

			 SET @SQLQuery = 'SELECT @Result = STRING_AGG(CAST(ID AS NVARCHAR) + ''-'' + '+ QUOTENAME(@GetColumnName)+','','') FROM '+@GetTableName+'' 

					

					--  PRINT @SQLQuery

					    -- Execute the SQL and store the result in @DropdownOptions

					    EXEC sp_executesql @SQLQuery, N'@Result NVARCHAR(MAX) OUTPUT', @DropdownOptions OUTPUT;

		

						DECLARE @remDoubleQuote VARCHAR(MAX) = @DropdownOptions;

		

						-- Split the string by commas and clean up empty values or invalid parts
							WITH StringParts AS (
							    SELECT value   FROM STRING_SPLIT(@DropdownOptions, ',')  WHERE value <> ''
							)
							-- Aggregate the cleaned-up values back into 
the desired format
						SELECT @DropdownOptions = '[' + STRING_AGG('"' + TRIM(value) + '"', ',') + ']' FROM StringParts;	

		

						--	PRINT @DropdownOptions

		

		          Update #tempDropdownData SET OptionValues = @remDoubleQuote, IsDependentForm='1', DependentForm ='API' WHERE Id = (@Counter + 1) AND  attachTableName = @GetTableName and attachColumnName = @GetColumnName

			END

			SET @Counter = @Counter + 1;

		END

		

		SELECT * FROM #tempDropdownData where columnName not in ('ClientCode', 'FormCode', 'IsActive', 'IsDeleted', 'CreatedBy', 'CreatedAt', 'UpdatedBy', 'UpdatedAt') 

	END

		



END;





GO

