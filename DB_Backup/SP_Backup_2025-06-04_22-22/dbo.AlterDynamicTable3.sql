CREATE PROCEDURE [dbo].[AlterDynamicTable3]



     @TableName NVARCHAR(128) , -- = 'Users',



	 @GridColumnInJsonFormat NVARCHAR(MAX), /*='

	  [{"tableName": "Users","columnName": "Mobile", "jointTableName": null,  "jointColumnName": null  },

	   {"tableName": "Users","columnName": "Email", "jointTableName": null, "jointColumnName": null  },

       {"tableName": "Users","columnName": "RoleId", "jointTableName": "ApplicationRoles", "jointColumnName": "RoleName" }]',



      -- {"tableName": "griddemotest","columnName": "RoleId", "jointTableName": "ApplicationRoles", "jointColumnName": "RoleType" }]',*/

	 

	 @ColumnsInJsonFormat NVARCHAR(MAX), /*='[

	{"columnName":"RoleId","dataType":"INT"},	

	{"columnName":"Email","dataType":"VARCHAR(MAX)"},

	{"columnName":"Mobile","dataType":"VARCHAR(MAX)"}]',



	--{"columnName":"MenuId","dataType":"INT"},

	--{"columnName":"FirstName","dataType":"VARCHAR(MAX)"},

	--{"columnName":"LastName","dataType":"VARCHAR(MAX)"}, */

	

	@FormControlsJsonFormat NVARCHAR(MAX), /* ='[

	{"columnName":"Email","controlType":"mat-input","validationType":"Email","required":true,"dropdownColumn":""},

	{"columnName":"Mobile","controlType":"mat-input","validationType":"Mobile","required":true,"dropdownColumn":""},

	{"columnName":"RoleId","controlType":"mat-select","validationType":"","required":true,"dropdownColumn":"ApplicationRoles.RoleName"}

	 ]',*/

	

	@RefrenceColumnsInJsonFormat NVARCHAR(MAX), /* ='[

	{"relationFromColumnName":"RoleId","relationTo":"ApplicationRoles","relationToColumnName":"ID"}]',

	--{"relationFromColumnName":"MenuId","relationTo":"ApplicationMenu","relationToColumnName":"ID"} */

	

	@RefrenceColumnNamesInJsonFormat NVARCHAR(MAX),/* = null ;

	--'[

	--{"relationFromColumnName":"RoleId" , "referenceColumnNamesForValues" : [{"tableName" : "ApplicationRole" ,"columnName" :"Role"},{"tableName" : "ApplicationRole" ,"columnName" :"RoleType"}]},

	--{"relationFromColumnName":"MenuId" , "referenceColumnNamesForValues" : [{"tableName" : "ApplicationMenu" ,"columnName" :"MenuName"},{"tableName" : "ApplicationMenu" ,"columnName" :"MenuInfo"}]}

	--]'; */

    @OutputMessage NVARCHAR(MAX) OUTPUT

AS

BEGIN

BEGIN TRY



DECLARE @AlterTableScript NVARCHAR(MAX);

DECLARE @GetFormCode NVARCHAR(MAX);



DECLARE @ClientFormName Varchar(max) = @TableName;

SET @TableName = CONCAT('' , REPLACE(@TableName, ' ', ''))



DECLARE @ClientCode Varchar(max) = (Select [ClientCode] from [Client] where id=1001)

DECLARE @ClientName Varchar(max) = (Select [ClientCode] from [Client] where id=1001)



SET @TableName = (Select FormName from FormCSS where ClientFormName = @ClientFormName)



DECLARE @FormName Varchar(max) = (Select [FormCode] from [FormCSS] Where ClientFormName = @TableName);



DECLARE @FormCode Varchar(max) = (Select [FormCode] from [FormCSS] Where FormName = @TableName);





--SET @GetFormCode = (SELECT Top 1 FormCode FROM FormFieldsInformation WHERE  TableName= @TableName)



-- Initialize variables

SET @AlterTableScript = 'ALTER TABLE ' + QUOTENAME(@TableName) + ' ADD ';



-- Construct the column definitions from JSON input

SELECT  @AlterTableScript = @AlterTableScript + CHAR(13) + CHAR(10) +

                             QUOTENAME(JsonData.columnName) + ' ' + JsonData.type + ','

FROM 

    OPENJSON(@ColumnsInJsonFormat) WITH (

        columnName NVARCHAR(MAX) '$.columnName',

        type NVARCHAR(MAX) '$.dataType'

    ) AS JsonData;



-- Append additional columns like ID and RecordId

SET @AlterTableScript = LEFT(@AlterTableScript, LEN(@AlterTableScript) - 1) + '';



PRINT @AlterTableScript



DECLARE @GetJoinedTables VARCHAR(MAX) ='';



   IF @RefrenceColumnsInJsonFormat is null
    BEGIN
	  -- SET @CreateTableScript += 'RecordId UNIQUEIDENTIFIER DEFAULT NEWID(),CreatedDate DateTime Default GETUTCDate(), CreatedBy VARCHAR(MAX),UpdatedDate DateTime, UpdatedBy VARCHAR(MAX))';
	 -- SET @Alt
erTableScript = @AlterTableScript;
	    SET @GetJoinedTables = '''' + @TableName +  ''''

		PRINT 'If Block'
	   PRINT @AlterTableScript
    END
    ELSE
    BEGIN

	  -- SET @CreateTableScript +=  ' RecordId UNIQUEIDENTIFIER DEFAULT NEWID(),CreatedDate D
ateTime Default GETUTCDate(), CreatedBy VARCHAR(MAX),UpdatedDate DateTime, UpdatedBy VARCHAR(MAX))';
	  --SET @CreateTableScript +=  ' RecordId UNIQUEIDENTIFIER DEFAULT NEWID())';
	  IF @RefrenceColumnsInJsonFormat is not null
	  BEGIN
        DECLARE @Re
lationsJson TABLE (
            relationFromColumnName NVARCHAR(MAX),
            relationTo NVARCHAR(MAX),
            relationToColumnName NVARCHAR(MAX)
        );

        -- Parse JSON input for references
        INSERT INTO @RelationsJson (relationF
romColumnName, relationTo, relationToColumnName)
        SELECT 
            JSON_VALUE(value, '$.relationFromColumnName') AS relationFromColumnName,
            JSON_VALUE(value, '$.relationTo') AS relationTo,
            JSON_VALUE(value, '$.relationToC
olumnName') AS relationToColumnName
        FROM OPENJSON(@RefrenceColumnsInJsonFormat);
	  END
        -- Construct FOREIGN KEY statements
        --DECLARE @ForeignKeyStatements NVARCHAR(MAX) = '';
       --SELECT @ForeignKeyStatements +=   ' FOREIGN KE
Y (' + QUOTENAME(relationFromColumnName) + ') REFERENCES ' +   QUOTENAME(relationTo) + '(' + 

							--			    CASE 

							--			        WHEN relationToColumnName != 'ID' THEN 'ID' 

							--			        ELSE '[ID]' 

							--			    END + '),'

							--			FROM @RelationsJson;



       -- -- Remove trailing comma and space
       -- SET @ForeignKeyStatements = LEFT(@ForeignKeyStatements, LEN(@ForeignKeyStatements) - 1);
        --SET @CreateTableScript +=  +   @ForeignKeyStatements + ')';

		SET @GetJoinedTables = (SELECT STRIN
G_AGG(QUOTENAME(relationTo, ''''), ', ') FROM @RelationsJson);
   
		 SET @GetJoinedTables = @GetJoinedTables  + ', ' + QUOTENAME(@TableName, '''');


    END
	PRINT 'Form Alter Script'
	print @GetJoinedTables
    -- Execute the CREATE TABLE script

   EX
EC sp_executesql @AlterTableScript;

    -- Handle FormControlsJson
    DECLARE @FormControlJson TABLE (
        columnName NVARCHAR(MAX),
        controlType NVARCHAR(MAX), 
        validationType NVARCHAR(MAX),
        [required] BIT,
		[lock] BIT,
    
    dropdownColumn NVARCHAR(MAX)
    );

    -- Parse JSON input for form controls
    INSERT INTO @FormControlJson (columnName, controlType, validationType, [required], [lock], dropdownColumn)
    SELECT 
        JSON_VALUE(value, '$.columnName') AS colu
mnName,
        JSON_VALUE(value, '$.controlType') AS controlType,
        JSON_VALUE(value, '$.validationType') AS validationType,
        JSON_VALUE(value, '$.required') AS [required],
		JSON_VALUE(value, '$.lock') AS [lock],
        JSON_VALUE(value, '
$.dropdownColumn') AS dropdownColumn
    FROM OPENJSON(@FormControlsJsonFormat);

    -- Handle GridColumnJson
    DECLARE @GridColumnJson TABLE (
        SrNo INT PRIMARY KEY IDENTITY(1,1),
        tableName NVARCHAR(MAX),
        columnName NVARCHAR(MAX
), 
        jointTableName NVARCHAR(MAX),
        jointColumnName NVARCHAR(MAX)
    );

    -- Parse JSON input for grid columns
    INSERT INTO @GridColumnJson (tableName, columnName, jointTableName, jointColumnName)
    SELECT 
        JSON_VALUE(value,
 '$.tableName') AS tableName,
        JSON_VALUE(value, '$.columnName') AS columnName,
        JSON_VALUE(value, '$.jointTableName') AS jointTableName,
        JSON_VALUE(value, '$.jointColumnName') AS jointColumnName
    FROM OPENJSON(@GridColumnInJsonFo
rmat);

	--DECLARE @RefrenceColumnJson TABLE (

	--	    relationFromColumnName NVARCHAR(MAX),

	--	    referenceColumnNamesForValues NVARCHAR(MAX)                      

	--	)                    

	--	-- Parse the JSON input and insert it into the table variable

	--	INSERT INTO @RefrenceColumnJson (relationFromColumnName, referenceColumnNamesForValues)

	--	SELECT 

	--	    JSON_VALUE(value, '$.relationFromColumnName') AS relationFromColumnName,

	--	    JSON_QUERY(value, '$.referenceColumnNamesForValues') AS referenceColumnNamesForValues

	--	FROM OPENJSON(@RefrenceColumnNamesInJsonFormat)

    -- Get joined tables
   
	PRINT 'Get Jointed Script'
	Print @GetJoinedTables

	-- Create temp table for all column list
    IF OBJECT_ID('tempdb..#NewColumnList') IS NOT NULL DROP TABLE #NewColumnLi
st;
		

	-- Create a new temp table

			CREATE TABLE #NewColumnList (

			    RowNum INT PRIMARY KEY IDENTITY(1,1), -- Identity column auto-increments

			    FieldTableName NVARCHAR(100),

			    FieldName NVARCHAR(100),

			    DataType NVARCHAR(100)

			);

			

			-- Insert data into the temp table, omitting RowNum (it auto-increments)

		DECLARE @SubQuery NVARCHAR(MAX) = 'INSERT INTO #NewColumnList (FieldTableName, FieldName, DataType)

			SELECT 

			    TABLE_NAME, 

			    COLUMN_NAME, 

			    DATA_TYPE 

			FROM INFORMATION_SCHEMA.COLUMNS

			WHERE TABLE_NAME IN ( '+ @GetJoinedTables + ') and COLUMN_NAME not in (''RecordId'', ''ID'',''ClientCode'', ''FormCode'', ''IsActive'', ''IsDeleted'',  ''UpdatedBy'', ''UpdatedAt'');'



			EXEC sp_executesql  @SubQuery;



		--	select * from #NewColumnList



		--	Select id from FormGridTableInfo where FormName = 'Payment' and FieldTableName = 'Payment' and FieldName = 'PaymentType' and DataType = 'varchar'

	

			

			--Select FieldTableName, FieldName , DataType from FormGridTableInfo where FormName in (@TableName)

			DECLARE @RowCount int = (Select COUNT(RowNum) from #NewColumnList)

			

			DECLARE @Counter int = 1

			

				While @Counter <= @RowCount

				BEGIN

				    

				    DECLARE @FieldTableName VARCHAR(MAX) = (Select FieldTableName from #NewColumnList where RowNum = @Counter)

			

					DECLARE @FieldName  VARCHAR(MAX) = (Select FieldName from #NewColumnList where RowNum = @Counter)

			

					DECLARE @DataType  VARCHAR(MAX) = (Select DataType from #NewColumnList where RowNum = @Counter)

			

					DECLAre @CheckExitsOrNot int = (Select id from FormGridTableInfo where FormName = @TableName and FieldTableName = @FieldTableName and FieldName = @FieldName and DataType = @DataType)

			

					IF @CheckExitsOrNot is null 

						BEGIN

						Print 'Column Not Found'

							DECLARE @SqlJoinedColumnNames VARCHAR(MAX) ='';

							DECLARE @InGridView BIT = 0;



						INSERT INTO FormGridTableInfo

										(

										    [FormName],

										    [PrimaryTableName],

										    [PrimaryFieldName],

										    [JointTableName],

										    [JointColumName],

										    [FieldNumber],

										    [FieldTableName],

										    [FieldName],

										    [DataType],

										    [GridLabel],

										    [InGridView],

										    [GridPosition],

										    [PipeName],

										    [PipePattern],

										     [BeforeText],

										    [AfterText],

										    [LinkReplace],

										    [LetterReplace],

										    [TrueFalseIconReplace],

										    [GridField6],

										    [GridField7],

										    [GridField8],

										    [GridField9],

										    [GridField10],

										    [RecordID],

											[FormCode]

										)

										VALUES

										(

										    @TableName,

										    @TableName,

										    (Select relationFromColumnName from @RelationsJson where relationFromColumnName=@FieldName) ,--SamplePrimaryField',

										    (Select relationTo from @RelationsJson where relationFromColumnName=@FieldName) ,--SampleJointTable',

										    (Select relationToColumnName from @RelationsJson where relationFromColumnName=@FieldName),--SampleJointColumn',

										    @Counter,

										    @FieldTableName,

										    @FieldName,

										    @DataType,

										    @FieldName,

										    @InGridView, -- IN Grid View true

										    (@Counter+1), --- Grid Position

										    N'',--'PipeName',

										    (Select valueFormat from DataType where DataTypeName=@DataType),--'PipePattern',

										    N'',--'GridField1',

										    N'',--'GridField2',

										    N'',--'GridField3',

										    N'',--'GridField4',

										    N'',--'GridField5',

										    N'',--'GridField6',

										    N'',--'GridField7',

										    N'',--'GridField8',

										    N'',--'GridField9',

										    N'',--'GridField10',

										    NEWID(),

											@FormCode

										);



					DECLARE @GetColumnValidationType VARCHAR(MAX) = (SELECT validationType FROM @FormControlJson WHERE  columnName= @FieldName)   



					DECLARE @GetRegxPattern VARCHAR(MAX) = (SELECT [pattern] FROM ValidationPatterns WHERE  patternType = @GetColumnValidationType)  



					DECLARE @GetColumnErrorMessage VARCHAR(MAX) = (SELECT [errorMessage] FROM ValidationPatterns WHERE  patternType= @GetColumnValidationType)  



					DECLARE @DetectFormControlUsingFieldName VARCHAR(MAX) = (SELECT controlType FROM @FormControlJson WHERE  columnName= @FieldName)   



					DECLARE @LoadDropdownColumnName VARCHAR(MAX) = (SELECT dropdownColumn FROM @FormControlJson WHERE  columnName= @FieldName)  



					DECLARE @FieldLock bit = (SELECT lock FROM @FormControlJson WHERE  columnName= @FieldName)  



					IF @LoadDropdownColumnName = '' or @LoadDropdownColumnName is null

					 BEGIN

					  SET @LoadDropdownColumnName = Null

					 END



					 if( @FieldTableName = @TableName)

					 BEGIN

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

								            [PlaceHolder],

								            [RegxPattern],

								            [ErrorMessage],

								            [ControlType],

								            [ControlCSS],

											[AttachedColumnNamesForValues] ,

								            [IsRequired],

											[LoadDataInDropdown],

											[PositionInForm] ,

											[DataFormat] ,

											[FieldLock] ,

											[Field9] ,

											[Field10],

											[RecordID],

											[FormCode]

								        ) VALUES (

								            @ClientName,

								            @ClientFormName,

								            @TableName,

								            @Counter, -- FieldNumber

								            @FieldName,

								            @DataType,

								            @FieldName,

								            (Select relationTo from @RelationsJson where relationFromColumnName=@FieldName),

								            (Select relationToColumnName from @RelationsJson where relationFromColumnName=@FieldName),

								            1, -- IsEnable (bit value)

								            1, -- IsVisible (bit value)

								            @FieldName,

								            @GetRegxPattern, -- RegxPattern

								            @GetColumnErrorMessage,

								            @DetectFormControlUsingFieldName,

								            'block w-full px-3 py-2 border-2 border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm',

								            NULL,--@GetAttachedColumnNameReferenceJson,

								            (SELECT [required] FROM @FormControlJson WHERE  columnName= @FieldName)   , -- Field3 is required or not

								            @LoadDropdownColumnName, -- Field5 dropdown , checkbox , radio button values label

											@Counter,--'Field6 Value', Form Field Position

								            (SELECT [valueFormat] FROM DataType WHERE  DataTypeName= @DataType) ,--'Field7 Value', -- angular pipe format 

								            @FieldLock,--'Field8 Value',

											NULL,--'Field9 Value',

								            NULL,--'Field10 Value',

								            NEWID(), -- RecordID (uniqueidentifier value)

											@FormCode

								        );

							END

						 END

				  SET @Counter = @Counter + 1;

				END

				
								DECLARE @shiftPosition int =(select max(GridPosition)+1 from FormGridTableInfo where FormCode = @FormCode)



								Update FormGridTableInfo set GridPosition=@shiftPosition where FormCode = @FormCode and FieldName ='CreatedBy'

								

								SET @shiftPosition =(select max(GridPosition)+1 from FormGridTableInfo where FormCode = @FormCode)

								

								Update FormGridTableInfo set GridPosition=@shiftPosition where FormCode = @FormCode and FieldName ='CreatedAt'




			SET @OutputMessage = 'Success : Table ' + @ClientFormName + ' has been updated successfully.'

		END TRY

		BEGIN CATCH

		    SET @OutputMessage = 'Error :' + ERROR_MESSAGE()

		END CATCH



PRINT @OutputMessage

END







--select * from FormFieldsInformation where TableName='SandeepJointForm'
GO

