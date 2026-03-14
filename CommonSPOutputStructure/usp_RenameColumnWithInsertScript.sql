CREATE OR ALTER PROCEDURE usp_RenameColumnWithInsertScript
    @TableName SYSNAME,
    @OldColumn SYSNAME,
    @NewColumn SYSNAME
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        -- Optional: Clear execution plan cache
    DBCC FREEPROCCACHE;

    -- Check if old column exists
    IF NOT EXISTS (
        SELECT 1 
        FROM INFORMATION_SCHEMA.COLUMNS
        WHERE TABLE_NAME = @TableName AND COLUMN_NAME = @OldColumn
    )
    BEGIN
        THROW 50002, 'Error: Old column does not exist in the table.', 1;
    END

    -- Check if new column already exists
    IF EXISTS (
        SELECT 1 
        FROM INFORMATION_SCHEMA.COLUMNS
        WHERE TABLE_NAME = @TableName AND COLUMN_NAME = @NewColumn
    )
    BEGIN
        THROW 50003, 'Error: New column name already exists in the table.', 1;
    END

    -- Rename column
    DECLARE @SQLRename NVARCHAR(MAX) =
        'EXEC sp_rename ''' + @TableName + '.' + @OldColumn + ''', ''' + @NewColumn + ''', ''COLUMN'';';
    PRINT 'Renaming column ' + @OldColumn + ' to ' + @NewColumn + ' in table ' + @TableName;
    EXEC(@SQLRename);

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
--EXEC usp_RenameColumnWithInsertScript
--    @TableName = 'FormDocumentDetails',
--    @OldColumn = 'FileCommentProvision1',
--    @NewColumn = 'FileComment';
