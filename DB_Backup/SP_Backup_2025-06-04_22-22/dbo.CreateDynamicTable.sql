CREATE PROCEDURE [dbo].[CreateDynamicTable]

     @TableName NVARCHAR(128), /*= 'Users Form',*/



	 @GridColumnInJsonFormat NVARCHAR(MAX),/*

	  [{"tableName": "griddemotest","columnName": "Mobile", "jointTableName": null,  "jointColumnName": null  },

	   {"tableName": "griddemotest","columnName": "LastName", "jointTableName": null, "jointColumnName": null  },

       {"tableName": "griddemotest","columnName": "RoleId", "jointTableName": "ApplicationRoles", "jointColumnName": "RoleName" },

       {"tableName": "griddemotest","columnName": "RoleId", "jointTableName": "ApplicationRoles", "jointColumnName": "RoleType" },

	 */



	 @ColumnsInJsonFormat NVARCHAR(MAX),/*='[

	{"columnName":"RoleId","dataType":"INT"},

	{"columnName":"MenuId","dataType":"INT"},

	{"columnName":"FirstName","dataType":"VARCHAR(MAX)"},

	{"columnName":"LastName","dataType":"VARCHAR(MAX)"},

	{"columnName":"Email","dataType":"VARCHAR(MAX)"},

	{"columnName":"Mobile","dataType":"VARCHAR(MAX)"}]',*/

	

	@FormControlsJsonFormat NVARCHAR(MAX),/*='[

	{"columnName":"RoleName","controlType":"mat-input","validationType":"Text","required":true,"dropdownColumn":""},

	{"columnName":"RoleType","controlType":"mat-input","validationType":"Text","required":true,"dropdownColumn":""},

	{"columnName":"Role Description","controlType":"mat-input","validationType":"Text","required":true,"dropdownColumn":""}

	 ]'*/

	

	@RefrenceColumnsInJsonFormat NVARCHAR(MAX), /*='[

	{"relationFromColumnName":"RoleId","relationTo":"ApplicationRole","relationToColumnName":"ID"},

	{"relationFromColumnName":"MenuId","relationTo":"ApplicationMenu","relationToColumnName":"ID"}]',*/

	

	@RefrenceColumnNamesInJsonFormat NVARCHAR(MAX),/*='[

	{"relationFromColumnName":"RoleId" , "referenceColumnNamesForValues" : [{"tableName" : "ApplicationRole" ,"columnName" :"Role"},{"tableName" : "ApplicationRole" ,"columnName" :"RoleType"}]},

	{"relationFromColumnName":"MenuId" , "referenceColumnNamesForValues" : [{"tableName" : "ApplicationMenu" ,"columnName" :"MenuName"},{"tableName" : "ApplicationMenu" ,"columnName" :"MenuInfo"}]}

	]',*/

	

	 @OutputMessage NVARCHAR(MAX) OUTPUT

AS

BEGIN



		DECLARE @CreateTableScript NVARCHAR(MAX);

		DECLARE @ClientFormName Varchar(max) = @TableName;



		DECLARE @ClientCode Varchar(max) = (Select [ClientCode] from [Client] where id=1001)



		DECLARE @ClientName Varchar(max) = (Select [ClientName] from [Client] where id=1001)



		 -- Check if @TableName contains a space
        IF CHARINDEX(' ', @TableName) > 0
        BEGIN
            -- Replace spaces with empty string and concatenate with 'FormData'
            SET @TableName = CONCAT('', REPLACE(@TableName, ' ', ''));
     
   END
        ELSE
        BEGIN
            -- Just concatenate with 'FormData' if no space is found
            SET @TableName = CONCAT('', @TableName);
        END



		-- Declare the variable for the table name

		--DECLARE @tableName NVARCHAR(100) = 'SomeTableName1234';

		

		-- Extract the 4-digit code from the string

		DECLARE @extractedCode NVARCHAR(4) = SUBSTRING(@tableName, PATINDEX('%[A-Z][A-Z][A-Z][A-Z]%', @tableName), 4);

		

		-- Generate a 4-digit random number

		DECLARE @randomNumber NVARCHAR(4) = RIGHT('0000' + CAST(CAST(ABS(CHECKSUM(NEWID())) % 10000 AS NVARCHAR) AS NVARCHAR(4)), 4);

		

		-- Concatenate the extracted code with the random number

		DECLARE @concatenatedResult NVARCHAR(8) = Upper(@extractedCode) + @randomNumber;

		

		-- Select the result

		--SELECT @concatenatedResult AS ConcatenatedCode;



		

		-- Initialize variables

		SET @CreateTableScript = 'CREATE TABLE ' + QUOTENAME(@TableName) + ' ( ID INT PRIMARY KEY IDENTITY(1001,1),';

		

		-- Construct the column definitions from JSON input

		SELECT  @CreateTableScript = @CreateTableScript + CHAR(13) + CHAR(10) +

		                             QUOTENAME(JsonData.columnName) + ' ' + JsonData.type + ','

		FROM 

		    OPENJSON(@ColumnsInJsonFormat) WITH (

		        columnName NVARCHAR(MAX) '$.columnName',

		        type NVARCHAR(MAX) '$.dataType'

		    ) AS JsonData;

		

		-- Append additional columns like ID and RecordId

		SET @CreateTableScript = @CreateTableScript +  'RecordId UNIQUEIDENTIFIER DEFAULT NEWID()';

		

		IF @RefrenceColumnsInJsonFormat IS NULL OR @RefrenceColumnsInJsonFormat = ''

		BEGIN

		    -- Remove the trailing comma and close the script

		    SET @CreateTableScript = @CreateTableScript + CHAR(13) + CHAR(10) + ')';

		END

		ELSE

		BEGIN

		    DECLARE @RelationsJson TABLE (

		        relationFromColumnName NVARCHAR(MAX),

		        relationTo NVARCHAR(MAX),

		        relationToColumnName NVARCHAR(MAX)

		    )                    

		    -- Parse the JSON input and insert it into the table variable

		    INSERT INTO @RelationsJson (relationFromColumnName, relationTo, relationToColumnName)

		    SELECT 

		        JSON_VALUE(value, '$.relationFromColumnName') AS relationFromColumnName,

		        JSON_VALUE(value, '$.relationTo') AS relationTo,

		        JSON_VALUE(value, '$.relationToColumnName') AS relationToColumnName

		    FROM OPENJSON(@RefrenceColumnsInJsonFormat)

		    

		    -- Declare a variable to store the SQL statement

		    DECLARE @query2 NVARCHAR(MAX) = ''

		    

		    -- Iterate through the parsed JSON data to construct the FOREIGN KEY statements

		    SELECT @query2 = @query2 + ' FOREIGN KEY (' + QUOTENAME(relationFromColumnName) + ') REFERENCES ' + QUOTENAME(relationTo) + '(' + QUOTENAME(relationToColumnName) + '), ' FROM @RelationsJson

		    

		    -- Remove the trailing comma and space

		    SET @query2 = LEFT(@query2, LEN(@query2))

		

		    SET @CreateTableScript = @CreateTableScript + ' , '+  @query2 +  ')';

		END

		

		DECLARE @FormControlJson TABLE (

		    columnName NVARCHAR(MAX),

		    controlType NVARCHAR(MAX), 

			validationType NVARCHAR(MAX),

			[required] bit,

			dropdownColumn NVARCHAR(MAX)

		)                    

		-- Parse the JSON input and insert it into the table variable

		INSERT INTO @FormControlJson (columnName, controlType,validationType,[required],dropdownColumn)

		SELECT 

		    JSON_VALUE(value, '$.columnName') AS columnName,

		    JSON_VALUE(value, '$.controlType') AS controlType,

			JSON_VALUE(value, '$.validationType') AS validationType,

			JSON_VALUE(value, '$.required') AS [required],

			JSON_VALUE(value, '$.dropdownColumn') AS dropdownColumn

		FROM OPENJSON(@FormControlsJsonFormat)





		DECLARE @RefrenceColumnJson TABLE (

		    relationFromColumnName NVARCHAR(MAX),

		    referenceColumnNamesForValues NVARCHAR(MAX)                      

		)                    

		-- Parse the JSON input and insert it into the table variable

		INSERT INTO @RefrenceColumnJson (relationFromColumnName, referenceColumnNamesForValues)

		SELECT 

		    JSON_VALUE(value, '$.relationFromColumnName') AS relationFromColumnName,

		    JSON_QUERY(value, '$.referenceColumnNamesForValues') AS referenceColumnNamesForValues

		FROM OPENJSON(@RefrenceColumnNamesInJsonFormat)



		

		PRINT @CreateTableScript -- Print the generated script for debugging

		

		BEGIN TRY

		    -- Execute the dynamic SQL statement

		    EXEC sp_executesql @CreateTableScript ,  @OutputMessage OUTPUT

		

		    DECLARE @ColumnCount INT = 0 

		    SET @ColumnCount=(SELECT COUNT(Column_Name) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME=@TableName)

		    DECLARE @Counter INT = 1 

		    WHILE @Counter <= @ColumnCount

		    BEGIN

		        DECLARE @ColumnName VARCHAR(MAX)

				DECLARE @DetectFormControlUsingFieldName VARCHAR(MAX) = NULL

		        SET @ColumnName = (SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME=@TableName AND ORDINAL_POSITION = @Counter)

		

		        DECLARE @IsVisible BIT = 1;

		        IF (@ColumnName = 'ID' OR @ColumnName = 'RecordId')

		        BEGIN

		            SET @IsVisible = 0;

		        END

		

		        DECLARE @DataType VARCHAR(MAX)

		        SET @DataType = (SELECT Data_Type FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME=@TableName AND ORDINAL_POSITION = @Counter AND COLUMN_NAME= @ColumnName)

		        

		        DECLARE @GetAttachedTableName VARCHAR(MAX) = NULL

		        SET @GetAttachedTableName = (SELECT relationTo FROM @RelationsJson WHERE  relationFromColumnName= @ColumnName)

		        

		        DECLARE @GetAttachedColumnName VARCHAR(MAX)= NULL

		        SET @GetAttachedColumnName = (SELECT relationToColumnName FROM @RelationsJson WHERE  relationFromColumnName= @ColumnName)



				

				DECLARE @GetColumnErrorMessage VARCHAR(MAX)= NULL

				DECLARE @GetRegxPattern VARCHAR(MAX)= NULL

				DECLARE @GetColumnValidationType VARCHAR(MAX)= NULL

				DECLARE @GetColumnRequired bit = 0;

				DECLARE @LoadDropdownColumnName VARCHAR(MAX)= NULL

				DECLARE @GetValueFormat VARCHAR(MAX)= NULL

		        

		

		        

				IF (@ColumnName = 'ID' OR @ColumnName = 'RecordId')

		        BEGIN

		            SET @DetectFormControlUsingFieldName ='mat-input' 

		        END

				ELSE

				BEGIN

					SET @DetectFormControlUsingFieldName = (SELECT controlType FROM @FormControlJson WHERE  columnName= @ColumnName)   

					

					SET @GetColumnValidationType = (SELECT validationType FROM @FormControlJson WHERE  columnName= @ColumnName)   



					SET @GetRegxPattern = (SELECT [pattern] FROM ValidationPatterns WHERE  patternType = @GetColumnValidationType)  



					SET @GetColumnErrorMessage = (SELECT [errorMessage] FROM ValidationPatterns WHERE  patternType= @GetColumnValidationType)  



					SET @LoadDropdownColumnName = (SELECT dropdownColumn FROM @FormControlJson WHERE  columnName= @ColumnName)  

					IF @LoadDropdownColumnName = '' or @LoadDropdownColumnName is null

					 BEGIN

					  SET @LoadDropdownColumnName = Null

					 END	



					SET @GetColumnRequired = (SELECT [required] FROM @FormControlJson WHERE  columnName= @ColumnName)   



					SET @GetValueFormat = (SELECT [valueFormat] FROM DataType WHERE  DataTypeName= @DataType) 

					

					IF @GetValueFormat = '' or @GetValueFormat is null

					 BEGIN

					  SET @GetValueFormat = Null

					 END	

				END				

		      

				DECLARE @GetAttachedColumnNameReferenceJson VARCHAR(MAX)= NULL

		        SET @GetAttachedColumnNameReferenceJson = (SELECT referenceColumnNamesForValues FROM @RefrenceColumnJson WHERE  relationFromColumnName= @ColumnName)

		        

		        INSERT INTO [dbo].[FormFieldsInformation] (

		            [ClientName],

		            [ClientFormName],

		            [TableName],

		            [FieldNumber],

		            [FieldName],

		            [FieldDataType],

		            [Label],

		            [AttachedTable],

		            [AttachedColumn],

		            [IsEnable],

		            [IsVisible],

		            [InGridView],

		            [PlaceHolder],

		            [RegxPattern],

		            [ErrorMessage],

		            [ControlType],

		            [ControlCSS],

					[GridLabel] ,

					[AttachedColumnNamesForValues] ,

		            [IsRequired],

		            [GridPosition],

		            [Field5],

					[PositionInForm] ,

					[Field7] ,

					[Field8] ,

					[Field9] ,

					[Field10],

		            [RecordID],

		            [ClientId],

		            [ClientCode],

		            [FormName],

		            [FormCode],

		            [IsActive],

		            [IsDeleted],

		            [CreatedBy],

		            [CreatedDate],

		            [UpdatedBy],

		            [UpdatedDate]

		        ) VALUES (

		            @ClientName,

		            @ClientFormName,

		            @TableName,

		            @Counter, -- FieldNumber

		            @ColumnName,

		            @DataType,

		            @ColumnName,

		            @GetAttachedTableName,

		            @GetAttachedColumnName,

		            1, -- IsEnable (bit value)

		            @IsVisible, -- IsVisible (bit value)

		            1, -- InGridView (bit value)

		            @ColumnName,

		            @GetRegxPattern, -- RegxPattern

		            @GetColumnErrorMessage,

		            @DetectFormControlUsingFieldName,

		            'block w-full px-3 py-2 border-2 border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm',

		            @ColumnName,

		            @GetAttachedColumnNameReferenceJson,

		            @GetColumnRequired, -- Field3 is required or not

		            @Counter, -- Field4 Grid Column Position

		            @LoadDropdownColumnName, -- Field5 dropdown , checkbox , radio button values label

					@Counter,--'Field6 Value', Form Field Position

		            @GetValueFormat,--'Field7 Value', -- angular pipe format 

		            NULL,--'Field8 Value',

					NULL,--'Field9 Value',

		            NULL,--'Field10 Value',

		            NEWID(), -- RecordID (uniqueidentifier value)

		            1001, -- ClientId

		            @ClientCode, -- client Code

		            @TableName,

		            @concatenatedResult, --form code

		            1, -- IsActive (bit value)

		            0, -- IsDeleted (bit value)

		            'Logged User',

		            GETUTCDATE(), -- CreatedDate

		            'Updated User',

		            GETUTCDATE() -- UpdatedDate

		        );

		        SET @Counter = @Counter + 1

		    END



			insert into FormCSS values(

				@ClientCode,

				@TableName,

				'bg-white shadow-md rounded-lg overflow-hidden',

				'bg-blue-500 text-white p-4 pb-4',

				'text-lg font-semibold',

				'bg-green-500 hover:bg-blue-700',

				'py-2 px-4 bg-gray-500 cursor-not-allowed text-white rounded-md',

				'flex justify-end space-x-4',

				'py-2 px-4 bg-green-500 text-white rounded-md hover:bg-indigo-700 focus:outline-none focus:ring focus:ring-gray-300',

				'py-2 px-4 bg-green-500 text-white rounded-md hover:bg-green-700 focus:outline-none focus:ring focus:ring-blue-300',

				'py-2 px-4 bg-green-500 text-white rounded-md hover:bg-green-700 focus:outline-none focus:ring focus:ring-blue-300',

				'py-2 px-4 bg-red-500 text-white rounded-md hover:bg-gray-700 focus:outline-none focus:ring focus:ring-gray-300',

				'min-w-full bg-white border border-gray-300 text-start overflow-y-auto ',

				'px-4 py-2 border-b-2 border-gray-300 text-start text-nowrap',

				'hover:bg-gray-200 text-nowrap',

				'px-4 py-2 border-b border-gray-300 nowrap',

				'fa fa-edit text-orange-500 icon-size',

				'fa fa-share-alt text-green-500 icon-size',

				'fa fa-envelope text-blue-500 icon-size',

				'fa fa-copy text-yellow-500 icon-size',

				'fa fa-trash text-red-500 icon-size')





				DECLARE @GridColumnJson TABLE (

					SrNo int Primary Key Identity (1,1),

				    tableName NVARCHAR(MAX),

				    columnName NVARCHAR(MAX), 

					jointTableName NVARCHAR(MAX),

					jointColumnName NVARCHAR(MAX)

				)                    

				-- Parse the JSON input and insert it into the table variable

				INSERT INTO @GridColumnJson (tableName, columnName,jointTableName,jointColumnName)

				SELECT 

				    JSON_VALUE(value, '$.tableName') AS tableName,

				    JSON_VALUE(value, '$.columnName') AS columnName,

					JSON_VALUE(value, '$.jointTableName') AS jointTableName,

					JSON_VALUE(value, '$.jointColumnName') AS jointColumnName

				FROM OPENJSON(@GridColumnInJsonFormat)



				DECLARE @RowCount int = (SELECT MAX(SrNo) FROM @GridColumnJson)   



				SET @Counter = 1

				WHILE @Counter <= @RowCount

				BEGIN



					DECLARE @GridFormName VARCHAR(MAX) = (SELECT tableName FROM @GridColumnJson WHERE  SrNo= @Counter) 



					DECLARE @GridColumnnName VARCHAR(MAX) = (SELECT columnName FROM @GridColumnJson WHERE  SrNo= @Counter)   



					DECLARE @GridJointTableName VARCHAR(MAX) = (SELECT jointTableName FROM @GridColumnJson WHERE  SrNo = @Counter) 



					DECLARE @GridJointColumnName VARCHAR(MAX) = (SELECT jointColumnName FROM @GridColumnJson WHERE  SrNo= @Counter)



					DECLARE @ColumnNameDataType VARCHAR(MAX) = (Select DATA_TYPE from INFORMATION_SCHEMA.COLUMNS where TABLE_NAME in(@TableName)  and COLUMN_NAME = @GridJointColumnName) 

					IF @ColumnNameDataType is null 

					BEGIN

					  SET @ColumnNameDataType = (Select DATA_TYPE from INFORMATION_SCHEMA.COLUMNS where TABLE_NAME in(@GridJointTableName)  and COLUMN_NAME = @GridJointColumnName) 

					END



					DECLARE @GetColumnPipePattern VARCHAR(MAX) = (Select [valueFormat] from DataType where  DataTypeName = @ColumnNameDataType )   



					



					--DECLARE @GetColumnErrorMessage = (SELECT [errorMessage] FROM ValidationPatterns WHERE  patternType= @GetColumnValidationType)



					INSERT INTO FormGridTable (

							[FormName] ,

							[TableName] ,

							[FieldName] ,

							[JointTableName] ,

							[JointColumName] ,

							[GridVisible] ,

							[PipeName] ,

							[PipePattern] ,

							[GridField1] ,

							[GridField2] ,

							[GridField3] ,

							[GridField4] ,

							[GridField5] ,

							[GridField6] ,

							[GridField7] ,

							[GridField8] ,

							[GridField9] ,

							[GridField10] 

						) VALUES (

						    @GridFormName, 

						    @GridFormName, 

						    @GridColumnnName, 

							@GridJointTableName,

							@GridJointColumnName,

						    1,  -- TRUE for GridVisible

						    NULL,--N'PipeName1', 

						    @GetColumnPipePattern,--N'PipePattern1', 

						    @ColumnNameDataType,--N'GridField1', Column Data Type

						    @Counter,--N'GridField2', Grid Position

						    NULL,--N'GridField3', 

						    NULL,--N'GridField4', 

						    NULL,--N'GridField5', 

						    NULL,--N'GridField6', 

						    NULL,--N'GridField7', 

						    NULL,--N'GridField8', 

						    NULL,--N'GridField9', 

						    NULL--N'GridField10'

						);



				  SET @Counter = @Counter + 1

				END		


		    SET @OutputMessage = 'Success : Table ' + @TableName + ' has been created successfully.'

		END TRY

		BEGIN CATCH

		    SET @OutputMessage = 'Error :' + ERROR_MESSAGE()

		END CATCH



--PRINT @OutputMessage













--Create table [ApplicationRole] ([Id] int primary key Identity(1001,1), [Role] varchar(max), [RoleType] varchar(MAX))



--Create table [ApplicationMenu] ([Id] int primary key Identity(1001,1), [MenuName] varchar(max), [MenuInfo] varchar(MAX))



--CREATE TABLE [USERS] ( ID INT PRIMARY KEY IDENTITY(1001,1),

--[Role] VARCHAR(MAX),

--[FirstName] VARCHAR(MAX),

--[LastName] VARCHAR(MAX),

--[Email] VARCHAR(MAX),

--[Mobile] VARCHAR(MAX),RecordId UNIQUEIDENTIFIER DEFAULT NEWID() ,  FOREIGN KEY ([ID]) REFERENCES [ApplicationRole]([ID]),  FOREIGN KEY ([ID]) REFERENCES [ApplicationMenu]([ID]))



--CREATE TABLE [USERS2] ( ID INT PRIMARY KEY IDENTITY(1001,1),

--[Role] VARCHAR(MAX),

--[FirstName] VARCHAR(MAX),

--[LastName] VARCHAR(MAX),

--[Email] VARCHAR(MAX),

--[Mobile] VARCHAR(MAX),RecordId UNIQUEIDENTIFIER DEFAULT NEWID()

--)



--select * from FormFieldsInformation

--truncate table FormFieldsInformation









END





--Select * from FormFieldsInformation


--DECLARE @Message NVARCHAR(250);

--exec [dbo].[CreateDynamicTable]  'Shri Ganesh',

-- '[{"columnName":"FirstName","dataType":"VARCHAR(MAX)"},{"columnName":"LastName","dataType":"VARCHAR(MAX)"}]',

-- '[{"columnName":"FirstName","controlType":"mat-input"},{"columnName":"LastName","controlType":"mat-input"}]',

-- '[{"relationFromColumnName":"FirstName","referenceColumnNamesForValues":{"tableName":"","columnName":""}},{"relationFromColumnName":"LastName","referenceColumnNamesForValues":{"tableName":"","columnName":""}}]',

-- '[]', @OutputMessage = @Message OUTPUT

-- SELECT @Message AS OutputMessage;
GO

