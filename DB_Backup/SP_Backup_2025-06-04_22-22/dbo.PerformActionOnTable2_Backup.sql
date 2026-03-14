Create PROCEDURE [dbo].[PerformActionOnTable2_Backup]

    @TableName NVARCHAR(MAX) = NULL,

    @Action NVARCHAR(MAX) = NULL,

    @RecordId NVARCHAR(MAX) = NULL,

    @JsonData NVARCHAR(MAX) = NULL,

    @JsonOutput NVARCHAR(MAX)  OUTPUT -- New output parameter for JSON data

AS

BEGIN

    DECLARE @SQL NVARCHAR(MAX)

    DECLARE @Columns NVARCHAR(MAX)

    DECLARE @Values NVARCHAR(MAX)

    DECLARE @KeyValuePairs NVARCHAR(MAX)

	DECLARE @JsonResult NVARCHAR(MAX)

	DECLARE @GetAllRecord NVARCHAR(MAX) = '';



    -- Initialize the output variable

    SET @JsonResult = '';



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

		

    -- Prepare SQL based on the action

    IF @Action = 'SELECT'

    BEGIN

	BEGIN TRY

		   

		--DECLARE @FormName VARCHAR(MAX) = 'ApplicationRoles';

       DECLARE @MainScript NVARCHAR(MAX) = ''



     DECLARE @CheckJoint int  = (SELECT Count(JointTableName) FROM FormGridTableInfo WHERE FormName = @TableName  AND JointTableName IS NOT NULL);

		PRINT @CheckJoint

	  IF @CheckJoint = 0

	  BEGIN



			--DECLARE @TableName VARCHAR(MAX) = 'ApplicationRoles' 

		

			DECLARE @GetColumnList TABLE (SrNo int primary Key Identity(1,1),

							FieldTableName NVARCHAR(MAX),

							FieldName NVARCHAR(MAX),

							GridPosition int)

			Insert Into @GetColumnList 

			    

			SELECT FieldTableName,FieldName,GridPosition FROM FormGridTableInfo WHERE FormName = @TableName  AND InGridView = 1 and FieldName not in ('RecordID','Id') order by GridPosition asc

		

		  --  SELECT * FROM @GetColumnList

		

		    DECLARE @GetJoinedTables NVARCHAR(MAX) = '';
		
			SET  @GetJoinedTables = (SELECT STRING_AGG(Concat(QUOTENAME(FieldTableName),'.',QUOTENAME(FieldName)), ', ') FROM @GetColumnList)
   
       -- SET @GetJoinedTables = (SELECT STRING_AGG(QUOTENAME(re
lationTo, ''''), ', ') FROM @RelationsJson);

		Print @GetJoinedTables

					

			      DECLARE @query NVARCHAR(MAX) ='SELECT ' + QUOTENAME(@TableName) + '.[RecordId],' +  @GetJoinedTables+ ' FROM' + QUOTENAME(@TableName);

				  SET @MainScript = @query		  

			END

			ELSE 

			BEGIN



			-- DECLARE @GetJoinedTableNames TABLE (SrNo int primary key Identity(1,1), JointTable VARCHAR(255),  FieldName VARCHAR(255) );

						

			-- INSERT INTO @GetJoinedTableNames (JointTable, FieldName)

			-- SELECT DISTINCT JointTableName, FieldName	FROM FormGridTableInfo	WHERE FormName = @TableName	AND JointTableName IS NOT NULL ;



		 -- --  SELECT * FRoM @GetJoinedTableNames

			-- DECLARE @JoinedTableNames VARCHAR(MAX) = (SELECT STRING_AGG(Concat('''',JointTable,''''), ', ') FROM @GetJoinedTableNames);

			-- SET @JoinedTableNames =  concat('''',@TableName,''',', @JoinedTableNames) ;

			-- PRINT @JoinedTableNames

			--  IF OBJECT_ID('tempdb..#TempTable2') IS NOT NULL

			--	 DROP TABLE #TempTable2;

				

			--	CREATE TABLE #TempTable2 ( SrNo INT PRIMARY KEY IDENTITY(1,1),   TABLE_NAME NVARCHAR(512), COLUMN_NAME NVARCHAR(512));

				

			--	-- Insert data into the temporary table using dynamic SQL

			--	DECLARE @Sql2 NVARCHAR(MAX) = '

			--	    INSERT INTO #TempTable2 (TABLE_NAME, COLUMN_NAME)

			--	    SELECT TABLE_NAME, COLUMN_NAME  FROM INFORMATION_SCHEMA.COLUMNS   WHERE TABLE_NAME IN ('+ @JoinedTableNames + ') and Column_name not in (''RecordId'',''ID'')

			--	';

				

			--	EXEC sp_executesql @Sql2;

				

			--	-- Verify the data in the temporary table

			----	SELECT * FROM #TempTable2;

			--	--DECLARE @FieldIsVisibleOrNot int =0

			--	DECLARE @SqlJoinedColumnNames VARCHAR(MAX) ='';

			--	DECLARE @Counter2 int = 1;

			--	DECLARE @RowCount2 int = (SELECT count(SrNo) FROM #TempTable2);



			--	 WHILE @Counter2 <= @RowCount2

			--		 BEGIN

					 

			--				DECLARE @TempJoinTableName VARCHAR(MAX) = (Select TABLE_NAME from #TempTable2 where SrNo=@Counter2)

		

			--				DECLARE @TempJoinFieldName VARCHAR(MAX) = (Select COLUMN_NAME from #TempTable2 where SrNo=@Counter2)

		

			--			 -- SET @TempTableName = (Select JointTableName from FormGridTable where TableName = @FormName  AND  JointColumName = @TempFieldName)

			--			 --IF @TempTableName is Null

			--			 --BEGIN

			--			 --    SET @TempTableName  = (Select TableName from FormGridTable where TableName = @FormName  AND  JointColumName = @TempFieldName)

			--			 --END



			--			 SET @FieldIsVisibleOrNot = (Select GridVisible from FormGridTable where FormName = @FormName  AND TableName = @TempTableName and FieldName = @TempFieldName)



			--			 IF @FieldIsVisibleOrNot  is null

			--			 BEGIN

			--			  SET @FieldIsVisibleOrNot = (Select GridVisible from FormGridTable where FormName = @FormName  AND TableName = @TempTableName and FieldName = @TempFieldName)

			--			 END

			--			 --PRINT @FieldIsVisibleOrNot

			--			 --IF @FieldIsVisibleOrNot = '1'

			--			-- BEGIN					

			--				IF @Counter2 = @RowCount2 

			--				BEGIN

			--				SET @SqlJoinedColumnNames = @SqlJoinedColumnNames + ' ' + QUOTENAME(@TempJoinTableName)+ '.' + QUOTENAME(@TempJoinFieldName) 

			--				END

			--				ELSE

			--				BEGIN

			--				SET @SqlJoinedColumnNames = @SqlJoinedColumnNames + ' ' + QUOTENAME(@TempJoinTableName)+ '.' + QUOTENAME(@TempJoinFieldName) + ','

			--				END

			--			 --END

			--		   SET @Counter2 = @Counter2 + 1;

			--		 END	

			--		--SET @SqlJoinedColumnNames = LEFT(@SqlJoinedColumnNames, LEN(@SqlJoinedColumnNames) - 1);

			--		PRINT @SqlJoinedColumnNames

			

		DECLARE @GetColumnList2 TABLE (SrNo int primary Key Identity(1,1),

							FieldTableName NVARCHAR(MAX),

							FieldName NVARCHAR(MAX),

							GridPosition int)

			Insert Into @GetColumnList2 

			    

			SELECT FieldTableName,FieldName,GridPosition FROM FormGridTableInfo WHERE FormName = @TableName  AND InGridView = 1 and FieldName not in ('RecordID','Id') order by GridPosition asc

		

		  --  SELECT * FROM @GetColumnList

		

		    SET @GetJoinedTables  = '';
		
			SET  @GetJoinedTables = (SELECT STRING_AGG(Concat(QUOTENAME(FieldTableName),'.',QUOTENAME(FieldName)), ', ') FROM @GetColumnList2)
   
       -- SET @GetJoinedTables = (SELECT STRING_AGG(QUOTENAME(relationTo, ''''),
 ', ') FROM @RelationsJson);

		Print @GetJoinedTables

					

			   --   DECLARE @query NVARCHAR(MAX) ='SELECT ' + QUOTENAME(@TableName) + '.[RecordId],' +  @GetJoinedTables+ ' FROM' + QUOTENAME(@TableName);

				  --SET @MainScript = @query		  



			-- Query to find foreign keys referencing the given table

			DECLARE @GetJoinedConstrants TABLE(

					 ForeignKeyName VARCHAR(MAX),

			    ParentTable VARCHAR(MAX),

			     ParentColumn VARCHAR(MAX),

			    ReferencedTable VARCHAR(MAX),

			    ReferencedColumn VARCHAR(MAX))



				INSERT INTO @GetJoinedConstrants 

			SELECT 

			    fk.name AS ForeignKeyName,

			    tp.name AS ParentTable,

			    cp.name AS ParentColumn,

			    tr.name AS ReferencedTable,

			    cr.name AS ReferencedColumn

			FROM 

			    sys.foreign_keys AS fk

			INNER JOIN 

			    sys.foreign_key_columns AS fkc ON fk.object_id = fkc.constraint_object_id

			INNER JOIN 

			    sys.tables AS tp ON fkc.parent_object_id = tp.object_id

			INNER JOIN 

			    sys.columns AS cp ON fkc.parent_object_id = cp.object_id AND fkc.parent_column_id = cp.column_id

			INNER JOIN 

			    sys.tables AS tr ON fkc.referenced_object_id = tr.object_id

			INNER JOIN 

			    sys.columns AS cr ON fkc.referenced_object_id = cr.object_id AND fkc.referenced_column_id = cr.column_id

			WHERE 

			    tp.name = @TableName

			    OR tr.name = @TableName;





				--SELECT * FROM @GetJoinedConstrants



				 DECLARE @Joint VARCHAR(MAX) = (SELECT STRING_AGG(Concat('LEFT JOIN ',QUOTENAME(ReferencedTable), ' ON ' , QUOTENAME(ParentTable) + '.' + QUOTENAME(ParentColumn) + '=' + QUOTENAME(ReferencedTable)+'.' + QUOTENAME(ReferencedColumn)),' ') FROM @GetJoine
dConstrants);



				 PRINT @joint



			-- PRINT @TableNames

				SET @query  =  'SELECT ' + QUOTENAME(@TableName) + '.[RecordId],' + @GetJoinedTables + ' FROM ' + QUOTENAME(@TableName) +' '+ @joint

				SET @MainScript = @query

				 -- PRINT @query

	END --ELSE END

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



		SET @InsertData = 'INSERT INTO ' + QUOTENAME(@TableName) +

		           ' (' + @Columns + ' ) VALUES (' +

				          @Values + ')';



        -- Execute the insert query

        EXEC sp_executesql @InsertData;



        -- Optionally, you may set @JsonOutput to indicate success or return inserted data

        SET @JsonOutput = 'Success : Data saved successful';  -- Example JSON output

		

		END TRY

    BEGIN CATCH

        SET @JsonOutput = 'Error :' + ERROR_MESSAGE()

    END CATCH

	--	PRINT @JsonOutput;

    END

    ELSE IF @Action = 'UPDATE'

    BEGIN

	BEGIN TRY

        DECLARE @UpdateStatements NVARCHAR(MAX) = '';



			SELECT 
			 @Columns = STRING_AGG(QUOTENAME([key]), ', '),
			 @Values = STRING_AGG(CASE WHEN [value] IS NULL THEN 'NULL' ELSE '''' + REPLACE(CAST([value] AS NVARCHAR(MAX)), '''', '''''') + '''' END, ', ')
		FROM 
			 OPENJSON(@JsonData)
			  WITH ([ke
y] NVARCHAR(100), [value] NVARCHAR(MAX));



        -- Extracting the key-value pairs to update

        --SELECT 

        --    @UpdateStatements = @UpdateStatements + QUOTENAME([key]) + ' = ''' + REPLACE([value], '''', '''''') + ''', '

        --FROM 

        --    OPENJSON(@JsonData);

        

        -- Remove the trailing comma and space from the update statements

       -- SET @UpdateStatements = LEFT(@UpdateStatements, LEN(@UpdateStatements) - 1);

        

        -- Generating the update query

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



        -- Optionally, you may set @JsonOutput to indicate success or return updated data

        SET @JsonOutput =  'Success : Data updated successful';  -- Example JSON output

		 END TRY

    BEGIN CATCH

        SET @JsonOutput = 'Error :' + ERROR_MESSAGE()

    END CATCH

	--	PRINT @JsonOutput;

    END

    ELSE IF @Action = 'DELETE'

    BEGIN

	BEGIN TRY

        SET @SQL = 'DELETE FROM ' + QUOTENAME(@TableName) + ' WHERE RecordId=''' + @RecordId + '''';



        -- Execute the delete query

        EXEC sp_executesql @SQL 



        -- Optionally, you may set @JsonOutput to indicate success or return deleted data

        SET @JsonOutput =  'Success : Data deleted successful'; 

	 END TRY

    BEGIN CATCH

        SET @JsonOutput = 'Error :' + ERROR_MESSAGE()

    END CATCH

		--PRINT @JsonOutput;-- Example JSON output

    END

	ELSE IF @Action = 'GETBYRECORDID'

    BEGIN

	BEGIN TRY

	  

	IF OBJECT_ID('tempdb..#GridColumns2', 'U') IS NOT NULL

		BEGIN

		    DROP TABLE #GridColumns2;

		END

		--DECLARE @TableName VARCHAR(MAX) = 'ApplicationRoles'



		--DECLARE @RecordId VARCHAR(MAX) = 'D68A4B0F-5488-4CCA-BEA7-8C42A6A99DB7'

		  SELECT  ROW_NUMBER() OVER (ORDER BY FieldNumber) AS SRNO,	

               FieldName INTO    #GridColumns2 FROM   FormFieldsInformation

			   WHERE TableName =  @TableName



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





GO

