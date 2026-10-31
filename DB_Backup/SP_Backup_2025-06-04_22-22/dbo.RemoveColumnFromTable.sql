CREATE PROCEDURE [dbo].[RemoveColumnFromTable]

    @TableName NVARCHAR(128),

    @AlterCommand NVARCHAR(MAX),

    @OutputMessage NVARCHAR(255) OUTPUT

AS

BEGIN



    DECLARE @AlterTableScript NVARCHAR(MAX);

    DECLARE @TableExists BIT;



	
	-- Handle table name formatting
	SET @TableName = REPLACE(@TableName, ' ', '');



    -- Check if the table already exists

    SET @TableExists = (

        SELECT CASE WHEN OBJECT_ID(@TableName, 'U') IS NOT NULL THEN 1 ELSE 0 END

    );



    IF @TableExists = 1

    BEGIN	

		

      -- Table exists, alter table logic

        SET @AlterTableScript = '';



        -- Drop columns based on AlterCommand

        DECLARE @ColumnName NVARCHAR(MAX);



        SELECT 

            @AlterTableScript = @AlterTableScript +

                'ALTER TABLE ' + QUOTENAME(@TableName) + ' DROP COLUMN ' +

                QUOTENAME(JsonData.columnName) + ';'

        FROM 

            OPENJSON(@AlterCommand) WITH (

                columnName NVARCHAR(MAX) '$.columnName'

            ) AS JsonData;



        -- Execute the alter table script

      

	  PRINT @AlterTableScript;



	  DECLARE @DropColumnName VARCHAR(MAX) =null;

		SELECT 

         @DropColumnName = 

                JsonData.columnName

        FROM 

            OPENJSON(@AlterCommand) WITH (

                columnName NVARCHAR(MAX) '$.columnName'

            ) AS JsonData

		BEGIN TRY

             EXEC sp_executesql @AlterTableScript;



			 PRINT @DropColumnName



			 DECLARE @getRowCount int = (Select count(JointTableName) from FormGridTableInfo where FormName = @TableName and PrimaryFieldName = @DropColumnName);



			 PRINT @getRowCount

			 IF @getRowCount = 1

			BEGIN		

				DECLARE @GetJoinedTableName VARCHAR(MAX) = (Select JointTableName from FormGridTableInfo where FormName = @TableName and PrimaryFieldName = @DropColumnName)

				

				PRINT @GetJoinedTableName

				

				Delete FormGridTableInfo Where FormName = @TableName and FieldTableName = @GetJoinedTableName

				

				Delete FormGridTableInfo Where FormName = @TableName and PrimaryFieldName = @DropColumnName

			END	

				

			  DELETE FROM FormFieldsInformation

            WHERE TableName = @TableName

            AND FieldName IN (

                SELECT JsonData.columnName

                FROM OPENJSON(@AlterCommand) WITH (

                    columnName NVARCHAR(MAX) '$.columnName'

                ) AS JsonData

            );



			 DELETE FROM FormGridTableInfo

            WHERE FormName = @TableName

            AND FieldName IN (

                SELECT JsonData.columnName

                FROM OPENJSON(@AlterCommand) WITH (

                    columnName NVARCHAR(MAX) '$.columnName'

                ) AS JsonData

            );





			 SELECT ORDINAL_POSITION ,Column_Name INTO #FreshTable FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = @TableName;



			 --SELECT  ROW_NUMBER() OVER (ORDER BY new.COLUMN_NAME) AS SRNO,

				--new.Column_Name

				--INTO 

				--    #RemovedColumns

				--FROM 

				--    #NewTable new

				--LEFT JOIN 

				--    #OldTable old

				--ON 

				--    new.COLUMN_NAME = old.COLUMN_NAME

				--WHERE 

				--	 new.COLUMN_NAME IS NULL;



				DECLARE @Counter int = 1;
				--DECLARE @TableName NVARCHAR(MAX) = 'YourTableName';  -- Declare and assign the @TableName variable
				
				DECLARE @FieldNumberUpdateCount int = (SELECT COUNT(Column_Name) FROM #FreshTable);
				
				WHILE @Counter <= 
@FieldNumberUpdateCount
				BEGIN
				    DECLARE @FieldNameValue NVARCHAR(MAX) = (SELECT COLUMN_NAME FROM #FreshTable WHERE ORDINAL_POSITION = @Counter);

				    DECLARE @FieldNumber int = (SELECT ORDINAL_POSITION FROM #FreshTable WHERE COLUMN_NAME = @F
ieldNameValue);
				    
				    DECLARE @DeleteCommand NVARCHAR(MAX) = 'UPDATE FormFieldsInformation SET FieldNumber = ' + CAST(@FieldNumber AS NVARCHAR) +
				                                           ' WHERE TableName = ''' + @TableName + ''' AND Fiel
dName = ''' + @FieldNameValue + '''';
				
				    EXEC sp_executesql @DeleteCommand;
				
				    SET @Counter = @Counter + 1;
				END;



				drop table #FreshTable

				--drop table #NewTable

				--drop table #RemovedColumns



            --EXEC sp_executesql @AlterTableScript;



            -- Delete corresponding metadata



            --EXEC sp_executesql @AlterTableScript;



            -- Delete corresponding metadata



			  SET @OutputMessage =  'Success : Columns dropped from table ' + @TableName + ' successfully.'; 

	 END TRY

    BEGIN CATCH

        SET @OutputMessage = 'Error :' + ERROR_MESSAGE();

    END CATCH           



        --    SET @OutputMessage = 'Columns dropped from table ' + @TableName + ' successfully.';

        --END TRY

        --BEGIN CATCH

        --    SET @OutputMessage = 'Error occurred while dropping columns from table: ' + ERROR_MESSAGE();

        --END CATCH

    END

    ELSE

    BEGIN

        SET @OutputMessage = Null ; --'Error : Table ' + @TableName + ' does not exist.';

    END

END

GO

