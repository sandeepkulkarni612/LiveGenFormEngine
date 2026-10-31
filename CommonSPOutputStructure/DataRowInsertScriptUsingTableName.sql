DECLARE @TableName SYSNAME = 'FormControls';
DECLARE @Columns NVARCHAR(MAX) = '';
DECLARE @Values NVARCHAR(MAX) = '';
DECLARE @InsertSQL NVARCHAR(MAX) = '';

-- Check if table exists
IF NOT EXISTS (
    SELECT 1
    FROM INFORMATION_SCHEMA.TABLES
    WHERE TABLE_NAME = @TableName
)
BEGIN
    THROW 50010, 'Error: Table does not exist.', 1;
END

-- Build column and values list
SELECT 
    @Columns = STRING_AGG(QUOTENAME(COLUMN_NAME), ', ') 
               WITHIN GROUP (ORDER BY ORDINAL_POSITION),
    @Values  = STRING_AGG(
                  CASE 
                      WHEN DATA_TYPE LIKE '%char%' OR DATA_TYPE LIKE '%text%' OR DATA_TYPE LIKE '%date%' 
                          THEN '''' + COLUMN_NAME + ''''
                      ELSE '' + COLUMN_NAME + ''
                  END, ', '
               ) WITHIN GROUP (ORDER BY ORDINAL_POSITION)
FROM INFORMATION_SCHEMA.COLUMNS
WHERE TABLE_NAME = @TableName;

-- Build insert statement
SET @InsertSQL = 'INSERT INTO ' + QUOTENAME(@TableName) + 
                 ' (' + @Columns + ')' + CHAR(13) +
                 'VALUES (' + @Values + ');';

PRINT @InsertSQL;
