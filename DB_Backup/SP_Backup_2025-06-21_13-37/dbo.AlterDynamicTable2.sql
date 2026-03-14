CREATE PROCEDURE [dbo].[AlterDynamicTable2]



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

DECLARE @ClientName Varchar(max) = (Select [ClientName] from [Client] where id=1001)





SET @GetFormCode = (SELECT Top 1 FormCode FROM FormFieldsInformation WHERE  TableName= @TableName)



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
        dropdownCo
lumn NVARCHAR(MAX)
    );

    -- Parse JSON input for form controls
    INSERT INTO @FormControlJson (columnName, controlType, validationType, [required], dropdownColumn)
    SELECT 
        JSON_VALUE(value, '$.columnName') AS columnName,
        JSON_V
ALUE(value, '$.controlType') AS controlType,
        JSON_VALUE(value, '$.validationType') AS validationType,
        JSON_VALUE(value, '$.required') AS [required],
        JSON_VALUE(value, '$.dropdownColumn') AS dropdownColumn
    FROM OPENJSON(@FormCon
trolsJsonFormat);

    -- Handle GridColumnJson
    DECLARE @GridColumnJson TABLE (
        SrNo INT PRIMARY KEY IDENTITY(1,1),
        tableName NVARCHAR(MAX),
        columnName NVARCHAR(MAX), 
        jointTableName NVARCHAR(MAX),
        jointColumnNa
me NVARCHAR(MAX)
    );

    -- Parse JSON input for grid columns
    INSERT INTO @GridColumnJson (tableName, columnName, jointTableName, jointColumnName)
    SELECT 
        JSON_VALUE(value, '$.tableName') AS tableName,
        JSON_VALUE(value, '$.colu
mnName') AS columnName,
        JSON_VALUE(value, '$.jointTableName') AS jointTableName,
        JSON_VALUE(value, '$.jointColumnName') AS jointColumnName
    FROM OPENJSON(@GridColumnInJsonFormat);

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
    IF OBJECT_ID('tempdb..#TempTableForGetAllColumnList') IS NOT NULL
     
   DROP TABLE #TempTableForGetAllColumnList;

    CREATE TABLE #TempTableForGetAllColumnList (
        SrNo INT PRIMARY KEY IDENTITY(1,1),
        TABLE_NAME NVARCHAR(512),
        ORDINAL_POSITION INT,
        COLUMN_NAME NVARCHAR(512),
        DATA_TYPE
 NVARCHAR(512),
        IS_NULLABLE NVARCHAR(512)
    );

    -- Insert data into the temp table
  DECLARE @Sql2 NVARCHAR(MAX) = '

    INSERT INTO #TempTableForGetAllColumnList (TABLE_NAME, ORDINAL_POSITION, COLUMN_NAME, DATA_TYPE, IS_NULLABLE)

    SELECT TABLE_NAME, ORDINAL_POSITION, COLUMN_NAME, DATA_TYPE, IS_NULLABLE

    FROM INFORMATION_SCHEMA.COLUMNS

    WHERE TABLE_NAME IN (' + @GetJoinedTables + ')

      AND COLUMN_NAME NOT IN (''RecordId'', ''ID'')';

    EXEC sp_executesql @Sql2;



	PRINT @Sql2



				--SELECT * FROM #TempTableForGetAllColumnList



				DECLARE @SqlJoinedColumnNames VARCHAR(MAX) ='';

				DECLARE @Counter int = 1;

				DECLARE @InGridView BIT = 0;

				DECLARE @RowCount int = (SELECT max(SrNo) FROM #TempTableForGetAllColumnList);



				 WHILE @Counter <= @RowCount

					 BEGIN



							DECLARE @TempTableName VARCHAR(MAX) = (Select TABLE_NAME from #TempTableForGetAllColumnList where SrNo=@Counter)

		

							DECLARE @TempColumnName VARCHAR(MAX) = (Select COLUMN_NAME from #TempTableForGetAllColumnList where SrNo=@Counter)



							DECLARE @CheckColumnExitsOrNot VARCHAR(MAX) = (Select ID from FormGridTableInfo where FormName=@TableName and  FieldTableName= @TempTableName AND FieldName = @TempColumnName)



							DECLARE @OrdinalPosition VARCHAR(MAX) = (Select ORDINAL_POSITION from #TempTableForGetAllColumnList where SrNo=@Counter)



					IF @CheckColumnExitsOrNot  is null 

					BEGIN

							DECLARE @TempDataType VARCHAR(MAX) = (Select DATA_TYPE from #TempTableForGetAllColumnList where SrNo=@Counter)							



							DECLARE @Fromcolumn VARCHAR(MAX) = (Select relationFromColumnName from @RelationsJson where relationFromColumnName=@TempColumnName) 

						

							DECLARE @JoinedTable VARCHAR(MAX) = (Select relationTo from @RelationsJson where relationFromColumnName=@TempColumnName) 



							DECLARE @TOcolumn VARCHAR(MAX) = (Select relationToColumnName from @RelationsJson where relationFromColumnName=@TempColumnName) 



							--DECLARE @PipeName VARCHAR(MAX) = (Select COLUMN_NAME from #TempTableForGetAllColumnList where SrNo=@Counter)



							DECLARE @Pattern VARCHAR(MAX) = (Select valueFormat from DataType where DataTypeName=@TempDataType)



							 IF @JoinedTable is null AND  @TempTableName = @TableName

							  BEGIN

							   SET @InGridView = 1

							  END

							  ELSE

							  BEGIN

							   SET @InGridView = 0

							  END



							  --CreatedDate DateTime Default GETUTCDate(), CreatedBy VARCHAR(MAX),UpdatedDate DateTime, UpdatedBy VARCHAR(MAX)

							  --IF @TempColumnName = 'UpdatedDate' OR  @TempColumnName = 'UpdatedBy'

							  --BEGIN

							  -- SET @InGridView = 0

							  --END





							--IF @Counter = 0

							--BEGIN

							--   SET @TempTableName = @TableName;

							--   SET @TempColumnName = 'ID';

							--   SET @OrdinalPosition = '0';

							--   SET @TempDataType ='int';



							--END



							--IF @Counter = @RowCount

							--BEGIN

							--   SET @TempTableName = @TableName;

							--   SET @TempColumnName = 'RecordID';

							--   SET @OrdinalPosition = @Counter;

							--   SET @TempDataType = 'uniqueidentifier';

							--END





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

										    [GridField1],

										    [GridField2],

										    [GridField3],

										    [GridField4],

										    [GridField5],

										    [GridField6],

										    [GridField7],

										    [GridField8],

										    [GridField9],

										    [GridField10],

										    [RecordID]

										)

										VALUES

										(

										    @TableName,

										    @TableName,

										    @Fromcolumn,--SamplePrimaryField',

										    @JoinedTable,--SampleJointTable',

										    @TOcolumn,--SampleJointColumn',

										    @Counter,

										    @TempTableName,

										    @TempColumnName,

										    @TempDataType,

										    @TempColumnName,

										    @InGridView, -- IN Grid View true

										    @Counter, --- Grid Position

										    N'',--'PipeName',

										    @Pattern,--'PipePattern',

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

										    NEWID()

										);



						END

						ELSE

						BEGIN

						   

						  -- 	DECLARE @TempTableName VARCHAR(MAX) = (Select TABLE_NAME from #TempTableForGetAllColumnList where SrNo=@Counter)

		

						--	DECLARE @TempColumnName VARCHAR(MAX) = (Select COLUMN_NAME from #TempTableForGetAllColumnList where SrNo=@Counter)



						--	DECLARE @FieldNameValue NVARCHAR(MAX) = (SELECT COLUMN_NAME FROM #FreshTable WHERE ORDINAL_POSITION = @Counter);
						--	DECLARE @FieldNumber int = (SELECT ORDINAL_POSITION FROM #FreshTable WHERE COLUMN_NAME = @FieldNameValue);
							
				DECLA
RE @UpdateCommand NVARCHAR(MAX) = 'UPDATE FormGridTableInfo SET FieldNumber = ''' + CAST(@Counter AS VARCHAR(MAX)) + ''', GridPosition = ' + CAST(@Counter AS VARCHAR(MAX)) + 

														' WHERE FormName = ''' + @TableName + ''' AND FieldName = ''' + @TempColumnName + '''' 

														+ ' AND FieldTableName = ''' + @TempTableName + '''';

														

														PRINT @UpdateCommand
				
							--PRINT @UpdateCommand

							EXEC sp_executesql @UpdateCommand;





						END



					   SET @Counter = @Counter + 1;

					 END	



				

				--  Select * From  FormGridTableInfo



				--  truncate table  FormGridTableInfo



		    DECLARE @ColumnCount INT =(SELECT COUNT(Column_Name) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME=@TableName)

		    DECLARE @Counter2 int = 1 

		    WHILE @Counter2 <= @ColumnCount

		    BEGIN



							

		        DECLARE @ColumnName VARCHAR(MAX)

				DECLARE @DetectFormControlUsingFieldName VARCHAR(MAX) = NULL

		        SET @ColumnName = (SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME=@TableName AND ORDINAL_POSITION = @Counter2)



				SET @CheckColumnExitsOrNot = (Select ID from FormFieldsInformation where FormName= @TableName AND FieldName  = @ColumnName)



				  DECLARE @IsVisible BIT = 0;



				IF @CheckColumnExitsOrNot  is null 

				BEGIN

		

		      

		        --IF (@ColumnName = 'ID' OR @ColumnName = 'RecordId')

		        --BEGIN

		        --    SET @IsVisible = 0;

		        --END

		

		        DECLARE @DataType VARCHAR(MAX)

		        SET @DataType = (SELECT Data_Type FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME=@TableName AND ORDINAL_POSITION = @Counter2 AND COLUMN_NAME= @ColumnName)

		        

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

		        

		

		        

				--IF (@ColumnName = 'ID' OR @ColumnName = 'RecordId')

		  --      BEGIN

		  --          SET @DetectFormControlUsingFieldName ='mat-input' 

		  --      END

				--ELSE

				--BEGIN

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



					 DECLARE @AutoGeneratedFormCode VARCHAR(MAX) = (SELECT top 1 [FormCode] FROM FormFieldsInformation WHERE  TableName= @TableName)   

					 --IF @LoadDropdownColumnName is null AND @DetectFormControlUsingFieldName = 'mat-select'

					 --BEGIN

					 --  SET @LoadDropdownColumnName = (SELECT [valueFormat] FROM DataType WHERE  DataTypeName= @DataType) 

					 --END



					

				--END				

		      

				--DECLARE @GetAttachedColumnNameReferenceJson VARCHAR(MAX)= NULL

		  --      SET @GetAttachedColumnNameReferenceJson = (SELECT referenceColumnNamesForValues FROM @RefrenceColumnJson WHERE  relationFromColumnName= @ColumnName)

		        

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

		            @Counter2, -- FieldNumber

		            @ColumnName,

		            @DataType,

		            @ColumnName,

		            @GetAttachedTableName,

		            @GetAttachedColumnName,

		            1, -- IsEnable (bit value)

		            1, -- IsVisible (bit value)

		            1, -- InGridView (bit value)

		            @ColumnName,

		            @GetRegxPattern, -- RegxPattern

		            @GetColumnErrorMessage,

		            @DetectFormControlUsingFieldName,

		            'block w-full px-3 py-2 border-2 border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm',

		            @ColumnName,

		            NULL,--@GetAttachedColumnNameReferenceJson,

		            @GetColumnRequired, -- Field3 is required or not

		            @Counter2, -- Field4 Grid Column Position

		            @LoadDropdownColumnName, -- Field5 dropdown , checkbox , radio button values label

					@Counter2,--'Field6 Value', Form Field Position

		            @GetValueFormat,--'Field7 Value', -- angular pipe format 

		            NULL,--'Field8 Value',

					NULL,--'Field9 Value',

		            NULL,--'Field10 Value',

		            NEWID(), -- RecordID (uniqueidentifier value)

		            1001, -- ClientId

		            @ClientCode, -- client Code

		            @TableName,

		            @AutoGeneratedFormCode, --form code

		            1, -- IsActive (bit value)

		            0, -- IsDeleted (bit value)

		            'Logged User',

		            GETUTCDATE(), -- CreatedDate

		            'Updated User',

		            GETUTCDATE() -- UpdatedDate

		        );

				END

				ELSE

				BEGIN

							DECLARE @UpdateCommand2 NVARCHAR(MAX) = 'UPDATE FormFieldsInformation SET FieldNumber = ' + CAST(@OrdinalPosition AS NVARCHAR) + ', PositionInForm = ' + CAST(@OrdinalPosition AS NVARCHAR) +
							                                       ' WHERE Tabl
eName = ''' + @TableName + ''' AND FieldName = ''' + @TempColumnName + '''';
																  
				
							EXEC sp_executesql @UpdateCommand2;

				END

		        SET @Counter2 = @Counter2 + 1

		    END



			--DECLARE @RowCount INT

				--SET @Counter = 1

					

				--	DECLARE @GetColumnList TABLE (

				--	    SrNo INT PRIMARY KEY IDENTITY(1,1),

				--	    FormName NVARCHAR(MAX),

				--	    FieldTableName NVARCHAR(MAX),

				--	    FieldName NVARCHAR(MAX)

				--	)

					

				--	-- Insert into the temporary table with the required columns

				--	INSERT INTO @GetColumnList 

				--	SELECT FormName, FieldTableName, FieldName 

				--	FROM FormGridTableInfo 

				--	WHERE FormName = @TableName 

				--	 -- AND InGridView = 1 

				--	  AND FieldName NOT IN ('RecordID', 'Id') 

				--	ORDER BY GridPosition ASC

					

				--	-- Get the total count of rows

				--	SET @RowCount = (SELECT COUNT(*) FROM @GetColumnList)

					

				--	-- Loop through each row in the temporary table

				--	WHILE @Counter <= @RowCount

				--	BEGIN

				--	    DECLARE @FormName NVARCHAR(MAX)

				--	    DECLARE @FieldTableName NVARCHAR(MAX)

				--	    DECLARE @FieldName NVARCHAR(MAX)

					

				--	    -- Retrieve the current row's values

				--	    SELECT @FormName = FormName, 

				--	           @FieldTableName = FieldTableName, 

				--	           @FieldName = FieldName 

				--	    FROM @GetColumnList 

				--	    WHERE SrNo = @Counter

					

				--	    -- Print the retrieved values

				--	    PRINT @FormName + ' ' + @FieldTableName + ' ' + @FieldName

					

				--	    -- Build the dynamic SQL query for updating GridPosition

				--	    DECLARE @sql NVARCHAR(MAX) = 

				--	        N'UPDATE FormGridTableInfo 

				--	          SET GridPosition = ' + CAST(@Counter AS NVARCHAR(MAX)) + ' , FieldNumber = ' + CAST(@Counter AS NVARCHAR(MAX)) + 

				--	        N' WHERE FormName = ''' + @FormName + 

				--	        N''' AND FieldTableName = ''' + @FieldTableName + 

				--	        N''' AND FieldName = ''' + @FieldName + ''''

					

				--	    -- Execute the dynamic SQL

				--	    EXEC sp_executesql @sql

					

				--	    -- Increment the counter

				--	    SET @Counter = @Counter + 1

				--	END

    

			SET @OutputMessage = 'Success : Table ' + @TableName + ' has been updated successfully.'

		END TRY

		BEGIN CATCH

		    SET @OutputMessage = 'Error :' + ERROR_MESSAGE()

		END CATCH



PRINT @OutputMessage

END







--select * from FormFieldsInformation where TableName='SandeepJointForm'
GO

