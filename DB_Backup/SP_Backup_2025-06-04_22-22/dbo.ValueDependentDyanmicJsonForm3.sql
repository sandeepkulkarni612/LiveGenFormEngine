CREATE PROCEDURE [dbo].[ValueDependentDyanmicJsonForm3]

    @TableName NVARCHAR(128)

	--@JsonOutput TEXT  OUTPUT -- New output parameter for JSON data

	

AS

BEGIN

    SET NOCOUNT ON;	
	--	DECLARE @TableName VARCHAR(MAX) ='UnitRemovalform'
		   -- Handle table name formatting
	SET @TableName = CONCAT('', REPLACE(@TableName, ' ', ''));



DECLARE @FormName VARCHAR(MAX) = @TableName;



--DECLARE @FormName VARCHAR(MAX) = 'UserRegistration'



DECLARE @MainJSON NVARCHAR(MAX) = '';



-- Build the JSON dynamically

SET @MainJSON = '{ "form": {'; 



-- Ensure the temp table does not exist before creation

IF OBJECT_ID('tempdb..#tempDropdownData') IS NOT NULL

    DROP TABLE #tempDropdownData;



-- Create temporary table

CREATE TABLE #tempDropdownData (

    iD INT IDENTITY(1,1),

	fieldNumber int ,

    columnName VARCHAR(255), 

	fieldDataType VARCHAR(255),

    [label] VARCHAR(255),

	attachTableName VARCHAR(255), 

    attachColumnName VARCHAR(255),

    isEnabled BIT,

    isVisible BIT,

	placeHolder VARCHAR(255),

	regxPattern VARCHAR(255),

	errorMessage VARCHAR(255),

	controlType VARCHAR(255),

	controlCSS VARCHAR(255),

	attachedColumnNamesForValues VARCHAR(255),

	isRequired BIT,

	loadDataInDropdown VARCHAR(255),

	positionInForm int,

	dataFormat VARCHAR(255),

	fieldLock bit,

	field9 VARCHAR(255),

	field10 VARCHAR(255),

	recordID VARCHAR(255),

	formCode VARCHAR(255),

    optionValues TEXT,

    isDependentForm BIT,

	dependentForm TEXT

);



-- Insert data into temp table

INSERT INTO #tempDropdownData (

	FieldNumber ,    columnName ,	FieldDataType,    [Label],	attachTableName ,     attachColumnName,    IsEnabled,    IsVisible,	PlaceHolder ,

	RegxPattern ,	ErrorMessage ,	ControlType ,	ControlCSS ,	AttachedColumnNamesForValues ,	IsRequired ,	LoadDataInDropdown ,

	PositionInForm ,	DataFormat ,	FieldLock ,	Field9 ,	Field10,	RecordID ,	FormCode  ,    OptionValues, IsDependentForm,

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

    NULL,

	NULL,

	NULL

FROM FormFieldsInformation 

WHERE TableName = @FormName order by PositionInForm ;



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
					-- Aggregate the cleaned-up values back into the desire
d format
				SELECT @DropdownOptions = '[' + STRING_AGG('"' + TRIM(value) + '"', ',') + ']' FROM StringParts;	



				--	PRINT @DropdownOptions



          Update #tempDropdownData SET OptionValues = @remDoubleQuote, IsDependentForm='1', DependentForm ='API' WHERE Id = (@Counter + 1) AND  attachTableName = @GetTableName and attachColumnName = @GetColumnName

	END

	SET @Counter = @Counter + 1;

END



SELECT * FROM #tempDropdownData where columnName not in ('ClientCode', 'FormCode', 'IsActive', 'IsDeleted', 'CreatedBy', 'CreatedAt', 'UpdatedBy', 'UpdatedAt')



END







----EXEC ValueDependentDyanmicJsonForm3 'NewFormTest'





--select * from FormFieldsInformation where TableName ='NewFormTest'



--update FormFieldsInformation set AttachedColumn ='ID' where id =1043



--SELECT  STRING_AGG(CAST(ID AS NVARCHAR) + '-' + [Hobby Type],',') FROM AddNewHobbies



GO

