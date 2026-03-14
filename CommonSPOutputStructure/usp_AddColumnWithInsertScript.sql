CREATE OR ALTER PROCEDURE usp_AddColumnWithInsertScript
    @TableName SYSNAME,
    @NewColumn SYSNAME,
    @DataType NVARCHAR(50),
    @DefaultValue NVARCHAR(MAX) = 'NULL'
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        -- Optional: Clear execution plan cache
    DBCC FREEPROCCACHE;

    -- Check if column already exists
    IF EXISTS (
        SELECT 1 
        FROM INFORMATION_SCHEMA.COLUMNS
        WHERE TABLE_NAME = @TableName 
          AND COLUMN_NAME = @NewColumn
    )
    BEGIN
        THROW 50001, 'Error: Column already exists in the table.', 1;
    END

    -- Add column
    DECLARE @SQLAdd NVARCHAR(MAX) =
        'ALTER TABLE ' + QUOTENAME(@TableName) +
        ' ADD ' + QUOTENAME(@NewColumn) + ' ' + @DataType +
        CASE WHEN @DefaultValue IS NOT NULL AND @DefaultValue <> 'NULL'
             THEN ' DEFAULT ' + @DefaultValue
             ELSE ''
        END + ';';

    PRINT 'Adding column ' + @NewColumn + ' to table ' + @TableName;
    EXEC(@SQLAdd);

    -- Generate INSERT Script
    DECLARE @Columns NVARCHAR(MAX) = '';
    DECLARE @Values NVARCHAR(MAX) = '';

    SELECT 
        @Columns = STRING_AGG(QUOTENAME(COLUMN_NAME), ', ') 
                   WITHIN GROUP (ORDER BY ORDINAL_POSITION),
        @Values  = STRING_AGG(
                      CASE 
                          WHEN DATA_TYPE LIKE '%char%' OR DATA_TYPE LIKE '%text%' OR DATA_TYPE LIKE '%date%' 
                              THEN '''<' + COLUMN_NAME + '>'''
                          ELSE '<' + COLUMN_NAME + '>'
                      END, ', '
                   ) WITHIN GROUP (ORDER BY ORDINAL_POSITION)
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_NAME = @TableName;

    DECLARE @InsertSQL NVARCHAR(MAX) =
        'INSERT INTO ' + QUOTENAME(@TableName) + ' (' + @Columns + ')' + CHAR(13) +
        'VALUES (' + @Values + ');';

    PRINT '--- SAMPLE INSERT SCRIPT ---';
    PRINT @InsertSQL;

END TRY
BEGIN CATCH
    PRINT '❌ SQL Error Occurred:';
    PRINT 'Message: ' + ERROR_MESSAGE();
    PRINT 'Error Number: ' + CAST(ERROR_NUMBER() AS NVARCHAR);
    PRINT 'Line: ' + CAST(ERROR_LINE() AS NVARCHAR);
END CATCH;
END


-- Update Veriables and execute

--EXEC usp_AddColumnWithInsertScript
--    @TableName = 'FormDocumentDetails',
--    @NewColumn = 'NewColumnName',
--    @DataType = 'NVARCHAR(200)',
--    @DefaultValue = '''DefaultText'''; -- or 'NULL'
