CREATE PROCEDURE PerformActionOnTable

    @TableName NVARCHAR(MAX) =null,

    @Action NVARCHAR(MAX) = null,

	@RecordId NVARCHAR(MAX) = null,

    @JsonData NVARCHAR(MAX) =null

AS

BEGIN

    DECLARE @SQL NVARCHAR(MAX)

    DECLARE @Columns NVARCHAR(MAX)

    DECLARE @Values NVARCHAR(MAX)

    DECLARE @KeyValuePairs NVARCHAR(MAX)





    -- Prepare SQL based on the action

	--------------------------- Select Query -----------------------------------------------

	   IF @Action = 'SELECT'

    BEGIN

	    DECLARE @GetAllRecord NVARCHAR(MAX) = '';



        SET @GetAllRecord = 'SELECT * FROM ' + QUOTENAME(@TableName);



		EXEC sp_executesql @GetAllRecord;



    END

	--------------------------    Insert Query -----------------------------------------------

    IF @Action = 'INSERT'

    BEGIN

	   DECLARE @InsertData NVARCHAR(MAX) = '';



			SELECT 

			    @Columns = STRING_AGG(QUOTENAME([key]), ', '),

			    @Values = STRING_AGG('''' + REPLACE(CAST([value] AS NVARCHAR(MAX)), '''', '''''') + '''', ', ')

			FROM 

			    OPENJSON(@JsonData);



        SET @InsertData = 'INSERT INTO ' + QUOTENAME(@TableName) + ' (' + @Columns + ') VALUES (' + @Values + ')'



		EXEC sp_executesql @InsertData;

    END

	-------------------------   Update Query -----------------------------------------------------

    ELSE IF @Action = 'UPDATE'

    BEGIN

			-- Temporary table to hold column updates

			DECLARE @UpdateStatements NVARCHAR(MAX) = '';



			-- Extracting the key-value pairs to update

			SELECT 

			    @UpdateStatements = @UpdateStatements + QUOTENAME([key]) + ' = ''' + REPLACE([value], '''', '''''') + ''', '

			FROM 

			    OPENJSON(@JsonData);

			

			-- Remove the trailing comma and space from the update statements

			SET @UpdateStatements = LEFT(@UpdateStatements, LEN(@UpdateStatements) - 1);

			

			-- Generating the update query

			DECLARE @UpdateQuery NVARCHAR(MAX);

			SET @UpdateQuery = '

			UPDATE ' + QUOTENAME(@TableName) + ' SET ' + @UpdateStatements + ' WHERE Id =' + @RecordId;

			

			--PRINT @UpdateQuery;

		

			-- Execute the update query

			EXEC sp_executesql @UpdateQuery;

    END

	--------------------------------------------  Delete Query -------------------------------------------

    ELSE IF @Action = 'DELETE'

    BEGIN



        SET @SQL = 'DELETE FROM ' + QUOTENAME(@TableName) + ' WHERE Id=' + @RecordId

    END



    -- Execute the dynamic SQL

    EXEC sp_executesql @SQL

END

GO

