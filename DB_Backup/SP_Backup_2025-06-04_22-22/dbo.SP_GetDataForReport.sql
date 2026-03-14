CREATE PROCEDURE [dbo].[SP_GetDataForReport]

    @Action NVARCHAR(MAX) = NULL,   

	@FormCode NVARCHAR(MAX) = NULL,

	@TableName NVARCHAR(MAX) = NULL,  

    @RecordId NVARCHAR(MAX) = NULL,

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

		--SET @TableName = (Select FormName from FormCSS where FormCode= @FormCode);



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

							FieldName NVARCHAR(MAX),

							GridPosition int)

			Insert Into @GetColumnList 

			    

			SELECT FieldTableName,FieldName,GridPosition FROM FormGridTableInfo WHERE FormName = @TableName  and FieldName not in ('RecordID','Id') order by GridPosition asc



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

			    

			SELECT FieldTableName,FieldName,GridPosition FROM FormGridTableInfo WHERE FormName = @TableName  AND FieldName not in ('RecordID','Id') order by GridPosition asc

		

		  -- SELECT * FROM @GetColumnList2

		

		    SET @GetJoinedTables  = '';
		
			SET  @GetJoinedTables = (SELECT STRING_AGG(Concat(QUOTENAME(FieldTableName),'.',QUOTENAME(FieldName)), ', ') FROM @GetColumnList2)
   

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



				 PRINT @GetJoinedTables
				 IF OBJECT_ID('tempdb..#tempTable') IS NOT NULL
				  DROP TABLE #tempTable
			
			CREATE TABLE #tempTable (id int primary key Identity(1,1), ColumnName NVARCHAR(MAX) )

			INSERT INTO #tempTable
			    SELECT TRIM(value) A
S ColumnName 
			    FROM STRING_SPLIT(@GetJoinedTables, ',')
			
			--SELECT * FROM #tempTable
			-- Convert comma-separated string into a table
			DECLARE @FormattedTables VARCHAR(MAX) = ''
			DECLARE @Counter INT = 1;
			DECLARE @MaxRow INT = (SELECT M
AX(ID) FROM #tempTable);
			PRINT @MaxRow
			WHILE @Counter <= @MaxRow
			BEGIN
							    
				DECLARE @GetFieldName VARCHAR(MAX) = (SELECT ColumnName from #tempTable WHERE id= @Counter )

				PRINt @GetFieldName

				DECLARE @FieldTableName VARCHAR(MAX)
 =  REPLACE(REPLACE(@GetFieldName,'[',''),']','')--REPLACE(PARSENAME(REPLACE(@GetFieldName, '[', ''), 2), ']', '') 

				DECLARE @beforeDot NVARCHAR(100), @afterDot NVARCHAR(100)
				SET @beforeDot = LEFT(@FieldTableName, CHARINDEX('.', @FieldTableName) -
 1)
				SET @afterDot = RIGHT(@FieldTableName, LEN(@FieldTableName) - CHARINDEX('.', @FieldTableName))

				DECLARE @GetDataType VARCHAR(MAX) = (SELECT DataType from FormGridTableInfo WHERE FormName = @TableName and FieldTableName = @beforeDot and FieldNa
me = @afterDot )
				PRINT @GetDataType

				DECLARE @GetPipePattern VARCHAR(MAX) = (SELECT PipePattern from FormGridTableInfo WHERE FormName = @TableName and FieldTableName = @beforeDot and FieldName = @afterDot )
				PRINT @GetPipePattern

				if(@Count
er = 1)
				BEGIN
				SET @FormattedTables = CONCAT('',@GetFieldName,',')
				END
				ELSE
				BEGIN
				DECLARE @abc VARCHAR(MAX)  ='';
				SET @abc = CASE WHEN trim(@GetDataType) = 'date' THEN  'Format(Cast('+ @GetFieldName + ' as Date),''' +@GetPipePat
tern+''') AS ' + quoteName(@afterDot) 
						        WHEN trim(@GetDataType) = 'datetime2' THEN  'Format(Cast('+ @GetFieldName + ' as DateTime2),''dd-MM-yyyy h:mm tt'') AS ' + quoteName(@afterDot) 
						       --WHEN TRIM(@GetDataType) = 'time' THEN   'F
ORMAT(CAST(' + @GetFieldName + ' AS TIME), ''h:mm tt'') AS ' + QUOTENAME(@afterDot)



				ELSE  @GetFieldName END
				SET @FormattedTables = CONCAT(@FormattedTables , @abc , ',')
				END
			    PRINT @Counter
				SET @Counter = @Counter + 1;
			END
 
			SET @FormattedTables  = LEFT(@FormattedTables, LEN(@FormattedTables) - CASE WHEN RIGH
T(@FormattedTables, 1) = ',' THEN 1 ELSE 0 END)
			PRINT @FormattedTables



				SET @query  =  'SELECT ' + QUOTENAME(@TableName) + '.[RecordId],' + @GetJoinedTables + ' FROM ' + QUOTENAME(@TableName) +' '+ @joint 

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

 



END



--select * from FormFieldsInformation



--select *  from ApplicationRole











 --EXEC SP_GetDataForReport 'SELECT' , 'UNIQ0169' ,  'User Registration' , 'a1981e96-7650-48d0-8fe3-51e023b2d6cc'  ,'' 
GO

