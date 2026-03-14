CREATE PROCEDURE [dbo].[SP_GetDataForReport]

    @Action NVARCHAR(MAX) = NULL,   

	@FormCode NVARCHAR(MAX) = NULL,

	@TableName NVARCHAR(MAX) = NULL,  

    @RecordId NVARCHAR(MAX) = NULL,

	@RecordIdForTableJoin NVARCHAR(MAX) = NULL,

	@FileUploadColumnName NVARCHAR(MAX) = NULL,

	@CheckBoxListColumnName NVARCHAR(MAX) = NULL,

	@FieldName NVARCHAR(MAX) = NULL,

   -- @JsonData NVARCHAR(MAX) = NULL,

    @JsonOutput NVARCHAR(MAX)  OUTPUT -- New output parameter for JSON data

AS

BEGIN

    DECLARE @SQL NVARCHAR(MAX)

    DECLARE @Columns NVARCHAR(MAX)

    DECLARE @Values NVARCHAR(MAX)

    DECLARE @KeyValuePairs NVARCHAR(MAX)

	DECLARE @JsonResult NVARCHAR(MAX)

	DECLARE @GetAllRecord NVARCHAR(MAX) = '';

	DECLARE @CheckRecordExists NVARCHAR(MAX) = '';

	



    -- Initialize the output variable

    SET @JsonResult = '';





	    --IF CHARINDEX(' ', @TableName) > 0

     --   BEGIN

     --       -- Replace spaces with empty string and concatenate with 'FormData'

     --       SET @TableName = CONCAT('', REPLACE(@TableName, ' ', ''));

     --   END

     --   ELSE

     --   BEGIN

     --       -- Just concatenate with 'FormData' if no space is found

     --       SET @TableName = CONCAT('', @TableName);

     --   END



		SET @TableName = (Select FormName from FormCSS where FormCode= @FormCode);

		--SET @TableName = (Select FormName from FormCSS where FormCode= @FormCode);



    -- Prepare SQL based on the action

    IF @Action = 'GETTABLEDATAFORREPORT'

    BEGIN

	BEGIN TRY

		   

		 --DECLARE @TableName VARCHAR(MAX) = 'Users';

       DECLARE @MainScript NVARCHAR(MAX) = ''



     DECLARE @CheckJoint int  = (SELECT Count(JointTableName) FROM FormGridTableInfo WHERE FormName = @TableName  AND JointTableName IS NOT NULL);

		PRINT @CheckJoint

	  IF @CheckJoint = 0

	  BEGIN

	  		

			--DECLARE @TableName VARCHAR(MAX) = 'UserRegistration';

			DECLARE @GetColumnList TABLE (SrNo int primary Key Identity(1,1),

							FieldTableName NVARCHAR(MAX),

							FieldName NVARCHAR(MAX),

							GridPosition int)

			Insert Into @GetColumnList 

			    

			SELECT FieldTableName,FieldName,GridPosition FROM FormGridTableInfo WHERE FormName = @TableName  and FieldName not in ('RecordID','Id', 'IsActive' , 'IsDeleted' , 'CreatedBy', 'CreatedAt', 'UpdatedBy', 'UpdatedAt') order by GridPosition asc



		    DECLARE @GetJoinedTables NVARCHAR(MAX) = '';

		

			SET  @GetJoinedTables = (SELECT STRING_AGG(Concat(QUOTENAME(FieldTableName),'.',QUOTENAME(FieldName)), ', ') FROM @GetColumnList)

   					

			      DECLARE @query NVARCHAR(MAX) ='SELECT ' + QUOTENAME(@TableName) + '.[RecordId],' +  @GetJoinedTables+ ' FROM' + QUOTENAME(@TableName) + ' where ' + QUOTENAME(@TableName) + '.[RecordId]=''' + @RecordId + '''';

				  SET @MainScript = @query		  

				  Print @query

			END

	  ELSE 

	  BEGIN



			--DECLARE @TableName VARCHAR(MAX) = 'Users';

		    DECLARE @GetColumnList2 TABLE (SrNo int primary Key Identity(1,1),

							FieldTableName NVARCHAR(MAX),

							FieldName NVARCHAR(MAX),

							GridPosition int)

			Insert Into @GetColumnList2 

			    

			SELECT FieldTableName,FieldName,GridPosition FROM FormGridTableInfo WHERE FormName = @TableName  AND FieldName not in ('RecordID','Id','IsActive' , 'IsDeleted' , 'CreatedBy', 'CreatedAt', 'UpdatedBy', 'UpdatedAt') order by GridPosition asc

		

		   --SELECT * FROM @GetColumnList2

		

		    SET @GetJoinedTables  = '';

		

			SET  @GetJoinedTables = (SELECT STRING_AGG(Concat(QUOTENAME(FieldTableName),'.',QUOTENAME(FieldName)), ', ') FROM @GetColumnList2)

   

					-- Step 3: Get join conditions (including mat-checkbox-list)

				DECLARE @GetColumnList3 TABLE (

				    SrNo INT PRIMARY KEY IDENTITY(1,1),

				    PrimaryTableName NVARCHAR(MAX),

				    PrimaryFieldName NVARCHAR(MAX),

				    JointTableName NVARCHAR(MAX),

				    JointColumName NVARCHAR(MAX),

				    ControlType NVARCHAR(100)

				);

				

				INSERT INTO @GetColumnList3

				SELECT DISTINCT 

				    fg.PrimaryTableName,

				    fg.PrimaryFieldName,

				    fg.JointTableName,

				    fg.JointColumName,

				    fi.ControlType

				FROM FormGridTableInfo fg

				LEFT JOIN FormFieldsInformation fi 

				    ON fi.FormCode = fg.FormCode AND fi.FieldName = fg.FieldName

				WHERE fg.FormCode = @FormCode

				  AND fg.JointTableName IS NOT NULL;





				-- Step 4: Build JOIN clauses with datatype handling

					DECLARE @Joint NVARCHAR(MAX) = (

					    SELECT STRING_AGG(

					        CASE 

					            WHEN ControlType = 'mat-checkbox-list' OR ControlType = 'file'THEN

					                'LEFT JOIN ' + QUOTENAME(JointTableName) + 

					                ' ON TRY_CAST(' + QUOTENAME(PrimaryTableName) + '.' + QUOTENAME(PrimaryFieldName) + ' AS INT)' +

					                ' = ' + QUOTENAME(JointTableName) + '.' + QUOTENAME(JointColumName)

					            ELSE

					                'LEFT JOIN ' + QUOTENAME(JointTableName) + 

					                ' ON ' + QUOTENAME(PrimaryTableName) + '.' + QUOTENAME(PrimaryFieldName) + 

					                ' = ' + QUOTENAME(JointTableName) + '.' + QUOTENAME(JointColumName)

					        END, ' '

					    )

					    FROM @GetColumnList3

					);



				 PRINT @GetJoinedTables

				 IF OBJECT_ID('tempdb..#tempTable') IS NOT NULL

				  DROP TABLE #tempTable

			

			CREATE TABLE #tempTable (id int primary key Identity(1,1), ColumnName NVARCHAR(MAX) )



			INSERT INTO #tempTable

			    SELECT TRIM(value) AS ColumnName 

			    FROM STRING_SPLIT(@GetJoinedTables, ',')

			

			--SELECT * FROM #tempTable

			-- Convert comma-separated string into a table

			DECLARE @FormattedTables VARCHAR(MAX) = ''

			DECLARE @Counter INT = 1;

			DECLARE @MaxRow INT = (SELECT MAX(ID) FROM #tempTable);

			PRINT @MaxRow

			WHILE @Counter <= @MaxRow

			BEGIN

							    

				DECLARE @GetFieldName VARCHAR(MAX) = (SELECT ColumnName from #tempTable WHERE id= @Counter )



				PRINt @GetFieldName



				DECLARE @FieldTableName VARCHAR(MAX) =  REPLACE(REPLACE(@GetFieldName,'[',''),']','')--REPLACE(PARSENAME(REPLACE(@GetFieldName, '[', ''), 2), ']', '') 



				DECLARE @beforeDot NVARCHAR(100), @afterDot NVARCHAR(100)

				SET @beforeDot = LEFT(@FieldTableName, CHARINDEX('.', @FieldTableName) - 1)

				SET @afterDot = RIGHT(@FieldTableName, LEN(@FieldTableName) - CHARINDEX('.', @FieldTableName))



				DECLARE @GetDataType VARCHAR(MAX) = (SELECT DataType from FormGridTableInfo WHERE FormName = @TableName and FieldTableName = @beforeDot and FieldName = @afterDot )

				PRINT @GetDataType



				DECLARE @GetPipePattern VARCHAR(MAX) = (SELECT PipePattern from FormGridTableInfo WHERE FormName = @TableName and FieldTableName = @beforeDot and FieldName = @afterDot )

				PRINT @GetPipePattern



				if(@Counter = 1)

				BEGIN

				SET @FormattedTables = CONCAT('',@GetFieldName,',')

				END

				ELSE

				BEGIN

				DECLARE @abc VARCHAR(MAX)  ='';

				SET @abc = CASE WHEN trim(@GetDataType) = 'date' THEN  'Format(Cast('+ @GetFieldName + ' as Date),''' +@GetPipePattern+''') AS ' + quoteName(@afterDot) 

						        WHEN trim(@GetDataType) = 'datetime2' THEN  'Format(Cast('+ @GetFieldName + ' as DateTime2),''dd-MM-yyyy h:mm tt'') AS ' + quoteName(@afterDot) 

						       --WHEN TRIM(@GetDataType) = 'time' THEN   'FORMAT(CAST(' + @GetFieldName + ' AS TIME), ''h:mm tt'') AS ' + QUOTENAME(@afterDot)





				ELSE  @GetFieldName END

				SET @FormattedTables = CONCAT(@FormattedTables , @abc , ',')

				END

			    PRINT @Counter

				SET @Counter = @Counter + 1;

			END

 

			SET @FormattedTables  = LEFT(@FormattedTables, LEN(@FormattedTables) - CASE WHEN RIGHT(@FormattedTables, 1) = ',' THEN 1 ELSE 0 END)

			PRINT @FormattedTables



				SET @query  =  'SELECT ' + QUOTENAME(@TableName) + '.[RecordId],' + @GetJoinedTables + ' , ' +   QUOTENAME(@TableName) + '.[CreatedAt], ' + QUOTENAME(@TableName) + '.[CreatedBy]' +' FROM ' + QUOTENAME(@TableName) +' '+ @joint 

				SET @MainScript = @query + 'where ' + QUOTENAME(@TableName) + '.[RecordId]=''' + @RecordId + ''''



				PRINT @query



	END 

	PRINT @MainScript

	EXEC sp_executesql @MainScript

	END TRY

    BEGIN CATCH

        SET @JsonOutput = 'Error :' + ERROR_MESSAGE()

    END CATCH

		PRINT @JsonOutput;

    END



	-- REPORT

    ELSE IF @Action = 'GETIMAGESFORREPORT'

    BEGIN

        --SET @CheckRecordExists = (SELECT TOP 1 RecordId FROM FormDocumentDetails WHERE FormCode = @FormCode AND RecordIdForTableJoin = @RecordIdForTableJoin AND FileUploadColumnName = @FileUploadColumnName);

        SELECT RecordId, CONCAT(FolderPath, AzureFileName) AS ImagePath FROM FormDocumentDetails WHERE FormCode = @FormCode AND RecordIdForTableJoin = @RecordIdForTableJoin AND FileUploadColumnName = @FileUploadColumnName;

        --IF @CheckRecordExists IS NOT NULL

        --BEGIN

        --    SET @ReturnStatus = 'SUCCESS';

        --    SET @ReturnMessage = 'Fetch operation completed';

        --END

        --ELSE

        --BEGIN

        --    SET @ReturnStatus = 'FAILURE';

        --    SET @ReturnMessage = 'No records found for the given FormCode and RecordId';

        --END

    END



	-- REPORT

		ELSE IF @Action = 'GETSELECTEDCHECKBOXLISTDATAFORREPORT'

		BEGIN

		    -- Step 1: Capture selected items

		    DECLARE @GetSelectedList TABLE (SelectedItemId INT);

		    DECLARE @ValueText NVARCHAR(MAX);

		

		    INSERT INTO @GetSelectedList (SelectedItemId)

		    SELECT SelectedItemId

		    FROM CheckBoxListData

		    WHERE RecordIdForTableJoin = @RecordIdForTableJoin

		      AND CheckBoxListColumnName = @CheckBoxListColumnName;

		

		    -- Step 2: Get dropdown source

		    DECLARE @GetDropDownName NVARCHAR(MAX) = (

		        SELECT LoadDataInDropdown 

		        FROM FormFieldsInformation 

		        WHERE FieldName = @CheckBoxListColumnName

		    );

		

		    DECLARE @GetDropDownValue NVARCHAR(MAX) = LTRIM(@GetDropDownName);

		    DECLARE @GetAttachedTableName NVARCHAR(100);

		    DECLARE @GetAttachedColumnName NVARCHAR(100);

		

		    SET @GetAttachedTableName = LEFT(@GetDropDownValue, CHARINDEX('.', @GetDropDownValue) - 1);

		    SET @GetAttachedColumnName = SUBSTRING(@GetDropDownValue, CHARINDEX('.', @GetDropDownValue) + 1, LEN(@GetDropDownValue));

		

		    -- Step 3: Create GLOBAL temp table

		    IF OBJECT_ID('tempdb..##TempDropdown') IS NOT NULL

		        DROP TABLE ##TempDropdown;

		

		    CREATE TABLE ##TempDropdown (

		        DataValue INT,

		        DataText NVARCHAR(MAX)

		    );

		

		    -- Step 4: Build dynamic insert query (but not creating the table inside)

		    DECLARE @PrepareDropdownInsert NVARCHAR(MAX) = '

		        INSERT INTO ##TempDropdown (DataValue, DataText)

		        SELECT ID AS DataValue, ' + QUOTENAME(@GetAttachedColumnName) + '

		        FROM ' + QUOTENAME(@GetAttachedTableName) + ';';

		

		    EXEC sp_executesql @PrepareDropdownInsert;

		

		    -- Step 5: Copy table variable to physical temp table

		    SELECT * INTO #SelectedList FROM @GetSelectedList;

		

		    -- Step 6: Join and aggregate

		    DECLARE @JoinAndAggregate NVARCHAR(MAX);

		    SET @JoinAndAggregate = '

		        SELECT @ValueText = STRING_AGG(tp.DataText, '','')

		        FROM #SelectedList AS ls

		        LEFT JOIN ##TempDropdown AS tp ON ls.SelectedItemId = tp.DataValue;

		    ';

		

		    EXEC sp_executesql

		        @JoinAndAggregate,

		        N'@ValueText NVARCHAR(MAX) OUTPUT',

		        @ValueText = @ValueText OUTPUT;

		

		    -- Step 7: Output

		    SET @JsonOutput = (SELECT @ValueText AS FinalValueText);

		

		    -- Step 8: Cleanup

		    DROP TABLE #SelectedList;

		

		    IF OBJECT_ID('tempdb..##TempDropdown') IS NOT NULL

		        DROP TABLE ##TempDropdown;

		END



    -- REPORT

    ELSE IF @Action = 'GETJOINEDCOLUMNNAMEFORREPORT'

    BEGIN

	        DECLARE @GetJoinedColumnNameUsingDropdown NVARCHAR(MAX) = (SELECT LoadDataInDropdown FROM FormFieldsInformation WHERE FormCode = @FormCode AND FieldName= @FieldName) 

	        DECLARE @GetDropDownValue2 NVARCHAR(MAX) = LTRIM(@GetJoinedColumnNameUsingDropdown);

			

			DECLARE @GetAttachedTableName2 NVARCHAR(100);

			DECLARE @GetAttachedColumnName2 NVARCHAR(100);

			

			SET @GetAttachedTableName2 = LEFT(@GetDropDownValue2, CHARINDEX('.', @GetDropDownValue2) - 1);

			SET @GetAttachedColumnName2 = SUBSTRING(@GetDropDownValue2, CHARINDEX('.', @GetDropDownValue2) + 1, LEN(@GetDropDownValue2));



            SET @JsonOutput = @GetAttachedColumnName2;

    END



	ELSE IF @Action = 'GETCONTROLTYPEUSINGFIELDNAME'

    BEGIN

	        



            SET @JsonOutput = (SELECT ControlType FROM FormFieldsInformation WHERE FormCode = @FormCode AND FieldName= @FieldName);

    END

END



--select * from formgridtableinfo



--select * from FormFieldsInformation



--select *  from form











 --EXEC SP_GetDataForReport 'SELECT' , 'FSGS4230' ,  'fsgsdfgsdf' , 'A7E3DD09-A8CB-4CC1-9719-AA9F8138D887'  ,''  ,'' ,'','' 

--GO





--SELECT [fsgsdfgsdf].[RecordId],[fsgsdfgsdf].[sdfgsdfg], [fsgsdfgsdf].[fgfsgsfdgsfd], [fsgsdfgsdf].[GenderCatageory], [fsgsdfgsdf].[RepeterTest], [Gender].[GenderType], [fsgsdfgsdf].[CreatedBy], [Gender].[CreatedBy], [Gender].[CreatedAt], [fsgsdfgsdf].[
CreatedAt] FROM [fsgsdfgsdf] LEFT JOIN [Gender] ON [fsgsdfgsdf].[GenderCatageory]=[Gender].[ID]where [fsgsdfgsdf].[RecordId]='c62867cb-a56a
GO

