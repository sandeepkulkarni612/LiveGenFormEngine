CREATE PROCEDURE [dbo].[PerformActionOnTable3]

    @TableName NVARCHAR(MAX) = NULL, --'Coolear Cleaning Form',

    @Action NVARCHAR(MAX) = NULL, --'INSERT',

    @RecordId NVARCHAR(MAX) = NULL,

    @JsonData NVARCHAR(MAX) = NULL, --'[{"key":"Question1","value":"Mobile Test"},{"key":"Answer1","value":true},{"key":"Photo1","value":""},{"key":"Comment1","value":"dsfgsdfgdfsgdsfg"},{"key":"Photo2","value":""},{"key":"Commont2","value":"dfgsddfg"},{"
key":"Photo3","value":""},{"key":"Comment3","value":"fgsdfgdddfgdfdfg"}]',

    @ClientCode NVARCHAR(MAX) = NULL,

	@FormCode NVARCHAR(MAX) = NULL,

	@UserEmail NVARCHAR(MAX) = NULL,

	@FromDate NVARCHAR(MAX) = NULL,

	@ToDate NVARCHAR(MAX) = NULL,

	@FromRowNumber NVARCHAR(MAX) = null, --0,

	@ToRowNumber NVARCHAR(MAX) = null ,--'CAST(9223372036854775807 AS NVARCHAR)' ,

	@JsonOutput NVARCHAR(MAX)  OUTPUT -- New output parameter for JSON data



	--DECLARE @TableName NVARCHAR(MAX) = N'FSGS4230',

 --   @Action NVARCHAR(MAX) = N'SELECT',  -- Or 'INSERT', 'UPDATE', etc.

 --   @RecordId NVARCHAR(MAX) = 'CAF9E2C3-FC74-4181-A507-B38E0FA9766A',

 --   @JsonData NVARCHAR(MAX) = '[{"key":"UNIQ0854FirstName78FBE0F27256427EBE77B0282DD2B4F73F440B12A85D4B5BB1EDE1CFFA0873B8","value":"Shri"},

	--			  {"key":"UNIQ0854LastNameB159EB95E3A743A49AB2F2C5A36DC966297551E5DE874DFA9BF508393EFEB3FA","value":"Ganesh"},

	--			  {"key":"UNIQ0854Email5A17C36267BE4A468807E3660DF0CE6CCFEE912FFC2F4136A914A6DF88FAAD77","value":"shri123@example.com"},

	--			  {"key":"UNIQ0854MobileNo53D7A810D2834FDABA860E13700E290F5D60695AF1DA4D8080D440C0684C5D27","value":"9975263368"}]',

 --   @ClientCode NVARCHAR(MAX) = N'SAND',

 --   @FormCode NVARCHAR(MAX) = N'FSGS4230',

 --   @UserEmail NVARCHAR(MAX) = N'sandeep.kulkarni@qubesense.com',

 --   @FromDate NVARCHAR(MAX) = N'2025-04-24',

 --   @ToDate NVARCHAR(MAX) = N'2025-06-30';

 --   DECLARE @JsonOutput NVARCHAR(MAX) 

AS

BEGIN

    DECLARE @SQL NVARCHAR(MAX)

    DECLARE @Columns NVARCHAR(MAX)

    DECLARE @Values NVARCHAR(MAX)

    DECLARE @KeyValuePairs NVARCHAR(MAX)

	DECLARE @JsonResult NVARCHAR(MAX)

	DECLARE @GetAllRecord NVARCHAR(MAX) = '';



	 SET NOCOUNT ON;



    -- Initialize the output variable

    SET @JsonResult = '';





	    --IF CHARINDEX(' ', @TableName) > 0
     --   BEGIN
     --       -- Replace spaces with empty string and concatenate with 'FormData'
     --       SET @TableName = CONCAT('', REPLACE(@TableName, ' ', ''));
     --   END
     --   ELSE
     --   BEGI
N
     --       -- Just concatenate with 'FormData' if no space is found
     --       SET @TableName = CONCAT('', @TableName);
     --   END



		SET @TableName = (Select FormName from FormCSS where FormCode= @FormCode);

		SET @FormCode = (Select FormCode from FormCSS where FormCode= @FormCode);

		SET @ClientCode = (Select ClientCode from FormCSS where FormCode= @FormCode);



    -- Prepare SQL based on the action

    IF @Action = 'SELECT'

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

							fieldName NVARCHAR(MAX),

							GridPosition int)

			Insert Into @GetColumnList 

			    

			SELECT FieldTableName,fieldName,GridPosition FROM FormGridTableInfo WHERE FormName = @TableName  AND InGridView = 1 and FieldName not in ('RecordId','Id', 'IsActive' , 'IsDeleted' , 'CreatedBy', 'CreatedAt', 'UpdatedBy', 'UpdatedAt') order by GridPosit
ion asc



			--['ClientCode', 'FormCode', 'IsActive', 'IsDeleted', 'CreatedBy', 'CreatedAt', 'UpdatedBy', 'UpdatedAt']



		    DECLARE @GetJoinedTables NVARCHAR(MAX) = '';
		
			SET  @GetJoinedTables = (SELECT STRING_AGG(Concat(QUOTENAME(FieldTableName),'.',QUOTENAME(fieldName)), ', ') FROM @GetColumnList)
   					

			   --   DECLARE @query NVARCHAR(MAX) ='SELECT ' + QUOTENAME(@TableName) + '.[RecordId],' +  @GetJoinedTables + ',' +  QUOTENAME(@TableName) + '.[CreatedBy],' +  QUOTENAME(@TableName) + '.[CreatedAt]  FROM' + QUOTENAME(@TableName);

				  --SET @MainScript = @query +' WHERE ' + QUOTENAME(@TableName) + '.[IsActive] = 1 ' +

						--					--' AND ' + QUOTENAME(@TableName) + '.[ClientCode] = ''' + @ClientCode + ''' ' +

						--					' AND ' + QUOTENAME(@TableName) + '.[CreatedBy] = ''' + @UserEmail + ''' ' +

						--					' AND CAST(' + QUOTENAME(@TableName) + '.[CreatedAt] AS DATE) >= ''' + CONVERT(NVARCHAR(10), @FromDate, 120) + ''' ' +

						--					' AND CAST(' + QUOTENAME(@TableName) + '.[CreatedAt] AS DATE) <= ''' + CONVERT(NVARCHAR(10), @ToDate, 120) + '''' +

						--					' ORDER BY '+ QUOTENAME(@TableName) + '.[CreatedAt]  desc' ;



					-- Assume: @FromRow INT, @ToRow INT are already declared



								DECLARE @query NVARCHAR(MAX) = 

											'SELECT * FROM (

												SELECT 

													ROW_NUMBER() OVER (ORDER BY ' + QUOTENAME(@TableName) + '.[CreatedAt] DESC) AS RowNum,

													COUNT(*) OVER() AS TotalRowCount,  -- Total row count

													' + QUOTENAME(@TableName) + '.[RecordId],

													' + @GetJoinedTables + ',

													' + QUOTENAME(@TableName) + '.[CreatedBy],

													' + QUOTENAME(@TableName) + '.[CreatedAt]

												FROM ' + QUOTENAME(@TableName) + '

												WHERE ' + QUOTENAME(@TableName) + '.[IsActive] = 1

													AND ' + QUOTENAME(@TableName) + '.[CreatedBy] = ''' + @UserEmail + '''

													AND CAST(' + QUOTENAME(@TableName) + '.[CreatedAt] AS DATE) >= ''' + CONVERT(NVARCHAR(10), @FromDate, 120) + '''

													AND CAST(' + QUOTENAME(@TableName) + '.[CreatedAt] AS DATE) <= ''' + CONVERT(NVARCHAR(10), @ToDate, 120) + '''

											) AS T

											WHERE T.RowNum BETWEEN ' + CAST(@FromRowNumber AS NVARCHAR) + ' AND ' + CAST(@ToRowNumber AS NVARCHAR) + '

											ORDER BY T.[CreatedAt] DESC';

								

								SET @MainScript = @query;







	  

	--			  Print @query

	--			  @ClientCode NVARCHAR(MAX) = NULL,

	--@FormCode NVARCHAR(MAX) = NULL,

	-- NVARCHAR(MAX) = NULL,

	--@FromDate NVARCHAR(MAX) = NULL,

	--@ToDate NVARCHAR(MAX) = NULL,

	



			END

	  ELSE 

	  BEGIN





			--DECLARE @TableName VARCHAR(MAX) = 'Users';

		    DECLARE @GetColumnList2 TABLE (SrNo int primary Key Identity(1,1),

							FieldTableName NVARCHAR(MAX),

							fieldName NVARCHAR(MAX),

							GridPosition int)

			Insert Into @GetColumnList2 

			    

			SELECT FieldTableName,fieldName,GridPosition FROM FormGridTableInfo WHERE FormName = @TableName  AND InGridView = 1 and FieldName not in ('RecordID','Id', 'IsActive' , 'IsDeleted' , 'CreatedBy', 'CreatedAt', 'UpdatedBy', 'UpdatedAt') order by GridPosit
ion asc

		

		  -- SELECT * FROM @GetColumnList2

		

		    SET @GetJoinedTables  = '';
		
			SET  @GetJoinedTables = (SELECT STRING_AGG(Concat(QUOTENAME(FieldTableName),'.',QUOTENAME(fieldName)), ', ') FROM @GetColumnList2)
   

					  DECLARE @GetColumnList3 TABLE (SrNo int primary Key Identity(1,1),

							PrimaryTableName NVARCHAR(MAX),

							PrimaryFieldName NVARCHAR(MAX),

							JointTableName NVARCHAR(MAX),

							JointColumName NVARCHAR(MAX)

							)

				Insert Into @GetColumnList3 

				 SELECT Distinct PrimaryTableName,PrimaryFieldName,JointTableName,JointColumName FROM FormGridTableInfo WHERE FormName = @TableName  AND JointTableName IS NOT NULL





				 DECLARE @Joint VARCHAR(MAX) = (SELECT STRING_AGG(Concat('LEFT JOIN ',QUOTENAME(JointTableName), ' ON ' , QUOTENAME(PrimaryTableName) + '.' + QUOTENAME(PrimaryFieldName) + '=' + QUOTENAME(JointTableName)+'.' + QUOTENAME(JointColumName)),' ') FROM @Get
ColumnList3);



				 PRINT @joint



				--SET @query  =  'SELECT ' + QUOTENAME(@TableName) + '.[RecordId],' + @GetJoinedTables + ',' + QUOTENAME(@TableName) + '.[CreatedBy],' +  QUOTENAME(@TableName) + '.[CreatedAt] FROM ' + QUOTENAME(@TableName) +' '+ @joint 

				--SET @MainScript = @query + 	' WHERE ' + QUOTENAME(@TableName) + '.[IsActive] = 1 ' +

				--							--' AND ' + QUOTENAME(@TableName) + '.[ClientCode] = ''' + @ClientCode + ''' ' +

				--							' AND ' + QUOTENAME(@TableName) + '.[CreatedBy] = ''' + @UserEmail + ''' ' +

				--							' AND CAST(' + QUOTENAME(@TableName) + '.[CreatedAt] AS DATE) >= ''' + CONVERT(NVARCHAR(10), @FromDate, 120) + ''' ' +

				--							' AND CAST(' + QUOTENAME(@TableName) + '.[CreatedAt] AS DATE) <= ''' + CONVERT(NVARCHAR(10), @ToDate, 120) + '''' +

				--							' ORDER BY '+ QUOTENAME(@TableName) + '.[CreatedAt]  desc' ;



				-- Build the inner query with ROW_NUMBER and COUNT(*) OVER()

					SET @query = '

					SELECT * FROM (

						SELECT 

							ROW_NUMBER() OVER (ORDER BY ' + QUOTENAME(@TableName) + '.[CreatedAt] DESC) AS RowNum,

							COUNT(*) OVER() AS TotalRowCount,

							' + QUOTENAME(@TableName) + '.[RecordId],

							' + @GetJoinedTables + ',

							' + QUOTENAME(@TableName) + '.[CreatedBy],

							' + QUOTENAME(@TableName) + '.[CreatedAt]

						FROM ' + QUOTENAME(@TableName) + ' ' + @joint + '

						WHERE ' + QUOTENAME(@TableName) + '.[IsActive] = 1 

							AND ' + QUOTENAME(@TableName) + '.[CreatedBy] = ''' + @UserEmail + '''

							AND CAST(' + QUOTENAME(@TableName) + '.[CreatedAt] AS DATE) >= ''' + CONVERT(NVARCHAR(10), @FromDate, 120) + '''

							AND CAST(' + QUOTENAME(@TableName) + '.[CreatedAt] AS DATE) <= ''' + CONVERT(NVARCHAR(10), @ToDate, 120) + '''

					) AS T

					WHERE T.RowNum BETWEEN ' + CAST(@FromRowNumber AS NVARCHAR) + ' AND ' + CAST(@ToRowNumber AS NVARCHAR) + '

					ORDER BY T.[CreatedAt] DESC';



					-- Final script assignment

					SET @MainScript = @query;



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

    ELSE IF @Action = 'INSERT'

	BEGIN

	 BEGIN TRY



	   DECLARE @tempLockCheck TABLE (

				    RowNum INT,

				    [Key] VARCHAR(MAX),

				    [Value] VARCHAR(MAX)

				);

				

				INSERT INTO @tempLockCheck (RowNum, [Key], [Value])

				SELECT 

				    ROW_NUMBER() OVER (ORDER BY (SELECT NULL)) AS RowNum,

				    [key] AS [Key], 

				    [value] AS [Value]

				FROM 

				    OPENJSON(@JsonData)

				    WITH ([key] NVARCHAR(100), [value] NVARCHAR(MAX));

	

	      -- select * from @tempLockCheck

				

				DECLARE @tempStr NVARCHAR(MAX) =' ';

				DECLARE @QueryCheck NVARCHAR(MAX) ='Select Top 1 Id FROM ' + @TableName + ' WHERE ';

				DECLARE @counter3 int = 1

				DECLARE @MaxValue int = (Select  max(rowNum) from @tempLockCheck)

				WHILE @counter3 <= @MaxValue

				BEGIN



					DECLARE @lockFieldCheck VARCHAR(MAX) = (Select [key] from @tempLockCheck Where RowNum = @counter3 )

					DECLARE @lockValueCheck VARCHAR(MAX) = (Select [Value] from @tempLockCheck Where RowNum = @counter3 )

					DECLARE @lockCheck bit = (Select FieldLock from FormFieldsInformation Where FieldName = @lockFieldCheck and TableName = @TableName )



					

					if(@lockCheck = '1')

					BEGIN

						  SET @tempStr =  Concat(@tempStr ,' ', QUOTENAME(@lockFieldCheck) , '=''' , @lockValueCheck ,''' and ');

					END



				   SET @counter3 = @counter3 + 1;

				END



				SET @QueryCheck =  concat(@QueryCheck, @tempStr);



				

				print @QueryCheck



				-- Remove the last 'AND' if it exists

				IF RIGHT(@QueryCheck, 5) = ' and '

				BEGIN

				    SET @QueryCheck = LEFT(@QueryCheck, LEN(@QueryCheck) - 4)

				END



				

				

				    print @QueryCheck



					-- Clean up if the table already exists

					IF OBJECT_ID('tempdb..#TempTable') IS NOT NULL

					    DROP TABLE #TempTable;

					

					-- Create the temporary table

					CREATE TABLE #TempTable (Id INT);

					

					-- Execute the dynamic query and insert the result

					INSERT INTO #TempTable (Id)

					EXEC sp_executesql @QueryCheck;

			

					-- Retrieve the data

					;

		 IF (SELECT ID FROM #TempTable) is null 

		 BEGIN

		DECLARE @InsertData NVARCHAR(MAX) = '';

		SELECT 
			 @Columns = STRING_AGG(QUOTENAME([key]), ', '),
			 @Values = STRING_AGG(CASE WHEN [value] IS NULL THEN 'NULL' ELSE '''' + REPLACE(CAST([value] AS NVARCHAR(MAX)), '''', '''''') + '''' END, ', ')
		FROM 
			 OPENJSON(@JsonData)
			  WITH ([key
] NVARCHAR(100), [value] NVARCHAR(MAX));



        --SELECT 

        --    @Columns = STRING_AGG(QUOTENAME([key]), ', '),

        --    @Values = STRING_AGG('''' + REPLACE(CAST([value=null? Null : ''] AS NVARCHAR(MAX)), '''', '''''') + '''', ', ')

        --FROM 

        --    OPENJSON(@JsonData);



        --SET @InsertData = 'INSERT INTO ' + QUOTENAME(@TableName) +

		      --     ' (' + @Columns + ',RecordID, IsActive , IsDeleted , CreatedBy , CreatedDate , UpdatedBy , UpdatedDate ) VALUES (' +

				    --      @Values + ', NEWID(),1,0,''Sandeep'',GETUTCDATE(),null,null)';



				DECLARE @InsertedId INT;

			--	DECLARE @SQL NVARCHAR(MAX);

				DECLARE @ParamDefinition NVARCHAR(MAX);

				DECLARE @NewlyInsertedRecordId NVARCHAR(MAX);

				

				-- Construct dynamic SQL with parameter placeholders

				SET @SQL = N'

				    INSERT INTO ' + QUOTENAME(@TableName) + ' (' + @Columns + ') 

				    VALUES (' + @Values + ');

				

				    SET @InsertedId = SCOPE_IDENTITY(); -- Capture the last inserted ID safely

				';

				

				-- Define parameter definition for sp_executesql

				SET @ParamDefinition = N'@InsertedId INT OUTPUT';

				

				-- Execute the dynamic SQL with OUTPUT parameter

				EXEC sp_executesql @SQL, @ParamDefinition, @InsertedId OUTPUT;

				

				-- Print or return the inserted ID

				PRINT @InsertedId;



				-- Construct dynamic SQL properly, ensuring @TableName is injected correctly
				SET @SQL = N' SELECT @NewlyInsertedRecordId = RecordId  FROM ' + QUOTENAME(@TableName) + ' WHERE ID = @InsertedId';
				
				-- Define parameter definition
				SET @Param
Definition = N'@InsertedId INT, @NewlyInsertedRecordId NVARCHAR(MAX) OUTPUT';

				EXEC sp_executesql @SQL, @ParamDefinition,  @InsertedId = @InsertedId, 
                    @NewlyInsertedRecordId = @NewlyInsertedRecordId OUTPUT;

					--DECLARE @sql NVA
RCHAR(MAX);

						--	        CreatedBy = NULL,



					SET @sql = '

					    UPDATE ' + QUOTENAME(@TableName) + '

					    SET 

					        IsActive = 1,

					        IsDeleted = 0,			

							CreatedBy = '''+ @UserEmail+''',

					        CreatedAt = GETUTCDATE(),

					        UpdatedBy = NULL,

					        UpdatedAt = NULL

					    WHERE RecordId = @NewlyInsertedRecordId;

					';



					EXEC sp_executesql @sql, N'@NewlyInsertedRecordId UNIQUEIDENTIFIER', @NewlyInsertedRecordId;


				
				-- Execute with parameters
				--EXEC sp_executesql @SQL, @ParamDefinition, 
    --                @InsertedId = @InsertedId, 
    --                @NewlyInsertedRecordId = @NewlyInsertedRecordId OUTPUT;

		

		--PRINT @InsertedId;

	--	PRINT @NewlyInsertedRecordId;

		---- Retrieve the last inserted ID correctly

		--SET @RecordId2 = SCOPE_IDENTITY();



		--PRINT @RecordId2

		

		-- Ensure @JsonOutput is properly formatted

			--DECLARE @JsonOutput NVARCHAR(MAX);



			SELECT @JsonOutput = (

			    SELECT 'Success' AS Result, 

			           'Data saved successfully' AS ResultMessage, 

			           CAST(@NewlyInsertedRecordId AS NVARCHAR(MAX)) AS ResultGuid 

			    FOR JSON PATH, WITHOUT_ARRAY_WRAPPER

			);

			

			PRINT @JsonOutput;



			END

			ELSE

			BEGIN

			   SELECT @JsonOutput = (

			    SELECT 'Error' AS Result, 

			           'Data all ready exits' AS ResultMessage, 

			           '' AS ResultGuid 

			    FOR JSON PATH, WITHOUT_ARRAY_WRAPPER

			);

			END

		

		END TRY

    BEGIN CATCH



	SELECT @JsonOutput = (

			    SELECT 'Error' AS Result, 

			           ERROR_MESSAGE() AS ResultMessage, 

			           '' AS ResultGuid 

			    FOR JSON PATH, WITHOUT_ARRAY_WRAPPER

			);



       -- SET @JsonOutput = 'Error :' + ERROR_MESSAGE()

    END CATCH

	--	PRINT @JsonOutput;

    END

    ELSE IF @Action = 'UPDATE'

    BEGIN

	BEGIN TRY

  --      DECLARE @UpdateStatements NVARCHAR(MAX) = '';



		--	SELECT 
		--	 @Columns = STRING_AGG(QUOTENAME([key]), ', '),
		--	 @Values = STRING_AGG(CASE WHEN [value] IS NULL THEN 'NULL' ELSE '''' + REPLACE(CAST([value] AS NVARCHAR(MAX)), '''', '''''') + '''' END, ', ')
		--FROM 
		--	 OPENJSON(@JsonData)
		--
	  WITH ([key] NVARCHAR(100), [value] NVARCHAR(MAX));



        -- Extracting the key-value pairs to update

        --SELECT 

        --    @UpdateStatements = @UpdateStatements + QUOTENAME([key]) + ' = ''' + REPLACE([value], '''', '''''') + ''', '

        --FROM 

        --    OPENJSON(@JsonData);

        

        -- Remove the trailing comma and space from the update statements

       -- SET @UpdateStatements = LEFT(@UpdateStatements, LEN(@UpdateStatements) - 1);

        

        -- Generating the update query



				

				INSERT INTO @tempLockCheck (RowNum, [Key], [Value])

				SELECT 

				    ROW_NUMBER() OVER (ORDER BY (SELECT NULL)) AS RowNum,

				    [key] AS [Key], 

				    [value] AS [Value]

				FROM 

				    OPENJSON(@JsonData)

				    WITH ([key] NVARCHAR(100), [value] NVARCHAR(MAX));

	

	      -- select * from @tempLockCheck

				

				SET @tempStr  ='';

				SET @QueryCheck ='Select Top 1 Id FROM ' + @TableName + ' WHERE RecordID not in ('''+@RecordId+''') and ';

				SET @counter3 = 1

				SET @MaxValue  = (Select  max(rowNum) from @tempLockCheck)

				WHILE @counter3 <= @MaxValue

				BEGIN



					SET @lockFieldCheck = (Select [key] from @tempLockCheck Where RowNum = @counter3 )

					SET @lockValueCheck  = (Select [Value] from @tempLockCheck Where RowNum = @counter3 )

					SET @lockCheck = (Select FieldLock from FormFieldsInformation Where FieldName = @lockFieldCheck and TableName = @TableName)



					

					if(@lockCheck = '1')

					BEGIN

						  SET @tempStr =  Concat(@tempStr ,' ', QUOTENAME(@lockFieldCheck) , '=''' , @lockValueCheck ,''' and ');

					END



				   

				   SET @counter3 = @counter3 + 1;

				END



				SET @QueryCheck =  concat(@QueryCheck, @tempStr);



				



				-- Remove the last 'AND' if it exists

				IF RIGHT(@QueryCheck, 5) = ' and '

				    SET @QueryCheck = LEFT(@QueryCheck, LEN(@QueryCheck) - 4)

				

				    print @QueryCheck



					-- Clean up if the table already exists

					IF OBJECT_ID('tempdb..#TempTableu') IS NOT NULL

					    DROP TABLE #TempTableu;

					

					-- Create the temporary table

					CREATE TABLE #TempTableu (Id INT);

					

					-- Execute the dynamic query and insert the result

					INSERT INTO #TempTableu (Id)

					EXEC sp_executesql @QueryCheck;



		 IF (SELECT ID FROM #TempTableu) is null

		 BEGIN





        DECLARE @UpdateQuery NVARCHAR(MAX);

        --SET @UpdateQuery = '

        --UPDATE ' + QUOTENAME(@TableName) + ' SET ' + @UpdateStatements + ' , UpdatedBy=''Sandeep'',  UpdatedDate = GETUTCDATE() WHERE Id =' + @RecordId;



		SET @UpdateQuery = 'UPDATE ' + QUOTENAME(@TableName) +' SET ' +
                 (SELECT STRING_AGG(QUOTENAME([key]) + ' = ' + CASE WHEN [value] IS NULL or [value] = '' THEN 'NULL' ELSE '''' + REPLACE(CAST([value] AS NVARCHAR(MAX)), '''', '''''') + ''''
 END, ', ')
                  FROM OPENJSON(@JsonData)
                  WITH ([key] NVARCHAR(100), [value] NVARCHAR(MAX))) + ' WHERE RecordId =''' + @RecordId + '''';



		-- SET @UpdateQuery = 'UPDATE ' + QUOTENAME(@TableName) + ' SET ' + @UpdateStatements + '  WHERE RecordId =''' + @RecordId + '''';

        

        -- Execute the update query

        EXEC sp_executesql @UpdateQuery ;

		 --ClientCode = ''' +@ClientCode + ''' ,

			--		        FormCode =  ''' + @FormCode + ''',



		SET @sql = '

					    UPDATE ' + QUOTENAME(@TableName) + '

					    SET 

						

					        UpdatedAt = GETUTCDATE()

					    WHERE RecordId = @RecordId;

					';



					EXEC sp_executesql @sql, N'@RecordId UNIQUEIDENTIFIER', @RecordId;



		--IF OBJECT_ID('tempdb..#tempUpdateTable') IS NOT NULL

		--		BEGIN

		--		    DROP TABLE #tempUpdateTable

		--		END



		--		-- Create the temporary table first

		--	SELECT 

		--	    ROW_NUMBER() OVER (ORDER BY (SELECT NULL)) AS Id, -- Counter column

		--	    [key] AS [Columns],

		--	    [value] AS [Values]

		--	INTO #tempUpdateTable

		--	FROM 

		--	    OPENJSON(@JsonData)

		--	    WITH ([key] NVARCHAR(MAX), [value] NVARCHAR(MAX));



		--	--SELECT * FROM #tempUpdateTable

				





		--		-- Select the data from the temporary table

		--		DECLARE @maxValue bigint = (SELECT MAX(Id) FROM #tempUpdateTable WHERE [Values] LIKE '%,%');

		--		DECLARE @Counter bigint = 1;

		--		WHILE @Counter <= @maxValue

		--		BEGIN



		--				DECLARE @tempColumn VARCHAR(MAX) =(SELECT [Columns] FROM #tempUpdateTable WHERE  Id = @Counter )

		--				DECLARE @tempValue VARCHAR(MAX) =(SELECT STRING_AGG([Values],',') FROM #tempUpdateTable WHERE  Id = @Counter )



		--				IF (SELECT MAX(Id) FROM #tempUpdateTable WHERE [Values] LIKE '%,%' and Id = @Counter) > 0 

		--				BEGIN



		--				        DECLARE @tempCommaSeprated TABLE (

		--						    Id BIGINT PRIMARY KEY IDENTITY (1,1), 

		--						    CommaValue NVARCHAR(MAX)

		--						);



		--						-- Insert split values into @tempCommaSeprated

		--						INSERT INTO @tempCommaSeprated (CommaValue)

		--						SELECT value FROM STRING_SPLIT(@tempValue, ',');

								

		--						-- Select to verify inserted values

		--						--SELECT * FROM @tempCommaSeprated;



		--					DECLARE @tempMax2 BIGINT =(SELECT max([Id]) FROM @tempCommaSeprated)

		--					DECLARE @Counter2 Bigint = 1



		--					WHILE @Counter2 <= @tempMax2

		--					BEGIN

		--						INSERT INTO MultipleCheckBoxListData (

		--									    [ClientName], 

		--									    [ClientCode], 

		--									    [FormName], 

		--									    [FormCode], 

		--									    [RecordIdForTableJoin], 

		--									    [UploadedBy], 

		--									    [UploadedDate], 

		--									    [IsActive], 

		--									    [ColumnName], 

		--									    [SelectedCheckBoxId]

		--									) VALUES (

		--									    'John Doe',            -- ClientName

		--									    'C12345',              -- ClientCode

		--									    'Form A',              -- FormName

		--									    'F123',                -- FormCode

		--									    @RecordId,            -- RecordIdForTableJoin

		--									    null,               -- UploadedBy

		--									    null,          -- UploadedDate

		--									    1,                     -- IsActive (1 = Active)

		--									    @tempColumn,         -- ColumnName

		--							            (SELECT [CommaValue] FROM @tempCommaSeprated WHERE  [Id] = @Counter2 ) -- SelectedCheckBoxId (Comma-separated values)

		--									);



		--							 SET @Counter2 = @Counter2 + 1;



		--					END		

							

		--					DECLARE @getTableName VARCHAR(MAX) = (SELECT LoadDataInDropdown FROM FormFieldsInformation where ClientFormName = @TableName AND FieldName = @tempColumn)



		--					-- Extract table name (before dot) and column name (after dot)

		--					DECLARE @BeforeDot NVARCHAR(MAX) = LEFT(@getTableName, CHARINDEX('.', @getTableName) - 1);

		--					DECLARE @AfterDot NVARCHAR(MAX) = RIGHT(@getTableName, LEN(@getTableName) - CHARINDEX('.', @getTableName));

							

		--					-- Declare variable to store result

		--					DECLARE @Result NVARCHAR(MAX);

							

		--					-- Build dynamic SQL

		--					DECLARE @SQL2 NVARCHAR(MAX) = '

		--					    SELECT @OutputResult = STRING_AGG(' + QUOTENAME(@AfterDot) + ', '','') FROM ' + QUOTENAME(@BeforeDot) + ';';

							

		--					-- Execute dynamic SQL and store result in @Result

		--					EXEC sp_executesql @SQL2, N'@OutputResult NVARCHAR(MAX) OUTPUT', @Result OUTPUT;



		--					PRINT @Result



		--					DECLARE @UpdateSQL NVARCHAR(MAX);



		--					SET @TableName = (Select FormName from FormCSS where ClientFormName= @TableName);



		--					SET @UpdateSQL = '

		--					    UPDATE ' + QUOTENAME(@TableName) + '

		--					    SET ' + QUOTENAME(@tempColumn) + ' = ''' + @Result + '''

		--					    WHERE RecordId = ''' + CAST(@RecordId AS NVARCHAR(MAX)) + ''';';

							

		--					-- Execute the dynamic update query

		--					EXEC sp_executesql @UpdateSQL;



		--					PRINT @UpdateSQL



		--					Print @UpdateSQL

		--				END



		--		   SET @Counter = @Counter + 1;

		--		END



        -- Optionally, you may set @JsonOutput to indicate success or return updated data

        SET @JsonOutput =  'Success : Data updated successfully';  -- Example JSON output

		END

		ELSE

		BEGIN

		  SET @JsonOutput =  'Error : Data allready Exits';  -- Example JSON output

		END

		 END TRY

    BEGIN CATCH

        SET @JsonOutput = 'Error :' + ERROR_MESSAGE()

    END CATCH

	--	PRINT @JsonOutput;

    END

    ELSE IF @Action = 'DELETE'

    BEGIN

	BEGIN TRY

       -- SET @SQL = 'DELETE FROM ' + QUOTENAME(@TableName) + ' WHERE RecordId=''' + @RecordId + '''';



		--Delete From ImagesData where RecordIdForTableJoin = @RecordId



        -- Execute the delete query

      --  EXEC sp_executesql @SQL   ClientCode = ''' +@ClientCode + ''' ,

					        --FormCode =  ''' + @FormCode + ''',



		SET @sql = '

					    UPDATE ' + QUOTENAME(@TableName) + '

					    SET 

						  

							UpdatedBy =  ''' + @UserEmail + ''',

					        UpdatedAt = GETUTCDATE(),

							IsActive = 0,

							IsDeleted = 1

					    WHERE RecordId = @RecordId;

					';



					EXEC sp_executesql @sql, N'@RecordId UNIQUEIDENTIFIER', @RecordId;



        -- Optionally, you may set @JsonOutput to indicate success or return deleted data

        SET @JsonOutput =  'Success : Data deleted successfully'; 

	 END TRY

    BEGIN CATCH

        SET @JsonOutput = 'Error :' + ERROR_MESSAGE()

    END CATCH

		--PRINT @JsonOutput;-- Example JSON output

    END

	ELSE IF @Action = 'GETBYRECORDID'

    BEGIN

	BEGIN TRY

	  

	IF OBJECT_ID('tempdb..#GridColumns2', 'U') IS NOT NULL DROP TABLE #GridColumns2;

		

		--DECLARE @TableName VARCHAR(MAX) = 'ApplicationRoles'

		--DECLARE @GetAllRecord NVARCHAR(MAX) = '';

		--DECLARE @RecordId VARCHAR(MAX) = 'D68A4B0F-5488-4CCA-BEA7-8C42A6A99DB7'

		  SELECT  ROW_NUMBER() OVER (ORDER BY FieldNumber) AS SRNO,	

               FieldName INTO    #GridColumns2 FROM   FormGridTableInfo

			   WHERE  FieldTableName=  @TableName



		  DECLARE @ColumnCount3 varchar(MAx) = (Select count(FieldName) from #GridColumns2)

			DECLARE @ColumnNames2 Nvarchar(MAx)

			DECLARE @Counter4 int = 1

			while @Counter4<=@ColumnCount3

			BEGIN

			    DECLARE @TempColumn2 varchar(max) = (Select FieldName from #GridColumns2 where SRNO=@Counter4)

				 IF @ColumnNames2 is not null

				 BEGIN

			     SET @ColumnNames2 = concat(@ColumnNames2,',',QUOTENAME(@TempColumn2)) 

				 END

				 ELSE

				 BEGIN

				  SET @ColumnNames2 = QUOTENAME(@TempColumn2)

				 END

				 SET @Counter4 = @Counter4+1

			END



			--Print @ColumnNames



        SET @GetAllRecord = 'SELECT '+ @ColumnNames2+ ' FROM ' + QUOTENAME(@TableName) + ' where RecordID='''+ @RecordId + '''';



		--print @GetAllRecord



       EXEC sp_executesql @GetAllRecord, @JsonOutput OUTPUT;



	   --SET @JsonResult =  @JsonOutput;

		-- Print the JSON output

	END TRY

    BEGIN CATCH

        SET @JsonOutput =  'Error :' + ERROR_MESSAGE()

    END CATCH

		PRINT @JsonOutput;

    END



    -- Optionally, handle other actions as needed



END



--select * from FormFieldsInformation



--select *  from ApplicationRole











--EXEC PerformActionOnTable3 'Coolear Cleaning Form' , 'INSERT' ,'' ,'[{"key":"Question1","value":"hdfhdfgh"},{"key":"Answer1","value":true},{"key":"Photo1","value":""},{"key":"Comment1","value":"dfghfghdghfghdf"},{"key":"Photo2","value":""},{"key":"Commo
nt2","value":"fdghfdghfghfgh"},{"key":"Photo3","value":""},{"key":"Comment3","value":"fdghfghfghfdgh"}]' ,''
GO

