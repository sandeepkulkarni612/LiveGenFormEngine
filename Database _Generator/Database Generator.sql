-- Change these two variables
DECLARE @TableName NVARCHAR(128) = 'fsgsdfgsdf'; -- <== Your table name
DECLARE @NumRows INT = 3; 
--DECLARE @BatchRow INT = 25; -- <== Number of records to insert

--DECLARE @RepetColumnHeading  int  = @NumRows / @BatchRow
--PRINT @RepetColumnHeading

--DECLARE @RemainingRow  int  = @NumRows % @BatchRow
--PRINT @RemainingRow


-- Internal variables
DECLARE @InsertSQL NVARCHAR(MAX) = '';
DECLARE @Columns NVARCHAR(MAX) = '';
DECLARE @MainScript NVARCHAR(MAX) = '';
DECLARE @i INT = 1;

-- Get list of columns (excluding identity, computed, and RecordId)
SELECT @Columns = STRING_AGG(QUOTENAME(c.name), ', ')
FROM sys.columns c
JOIN sys.tables t ON c.object_id = t.object_id
LEFT JOIN sys.computed_columns cc ON c.object_id = cc.object_id AND c.column_id = cc.column_id
WHERE t.name = @TableName
  AND c.is_identity = 0
  AND cc.name IS NULL
  AND c.name <> 'RecordId';

-- Header of INSERT
SET @InsertSQL = 'INSERT INTO [' + @TableName + '] (' + @Columns + ') VALUES' + CHAR(13);

-- Output batches
DECLARE @Batch NVARCHAR(MAX) = '';
DECLARE @Row NVARCHAR(MAX);

WHILE @i <= @NumRows
BEGIN
    SET @Row = '(';

    SELECT @Row +=
        CASE 
            WHEN c.name = 'RecordId' THEN '' -- Skip RecordId

            -- Audit fields
            WHEN c.name = 'CreatedBy' THEN '''sandeep.kulkarni@qubesense.com'', ' --'''' + CONCAT(LEFT(REPLACE(NEWID(), '-', ''), 10),'@example.com') + ''', '
            WHEN c.name = 'UpdatedBy' THEN '''NULL'', ' --'''sandeep.kulkarni@qubesense.com'', '
            WHEN c.name = 'IsActive' THEN '1, '
            WHEN c.name = 'IsDeleted' THEN '0, '
            WHEN c.name = 'CreatedAt' AND ty.name IN ('datetime', 'datetime2', 'smalldatetime') THEN 
                '''' + CONVERT(VARCHAR, GETDATE(), 121) + ''', '
            WHEN c.name = 'UpdatedAt' AND ty.name IN ('datetime', 'datetime2', 'smalldatetime') THEN 
                '''' + CONVERT(VARCHAR, GETDATE(), 121) + ''', '

            -- Data generators by type
            WHEN ty.name IN ('int', 'bigint', 'smallint', 'tinyint') THEN 
                CAST(ABS(CHECKSUM(NEWID()) % 1000) AS VARCHAR) + ', '
            WHEN ty.name IN ('decimal', 'numeric', 'money', 'smallmoney') THEN 
                CAST(ROUND(RAND(CHECKSUM(NEWID())) * 1000, 2) AS VARCHAR) + ', '
            WHEN ty.name IN ('float', 'real') THEN 
                CAST(RAND(CHECKSUM(NEWID())) * 1000 AS VARCHAR) + ', '
            WHEN ty.name = 'bit' THEN 
                CAST((ABS(CHECKSUM(NEWID())) % 2) AS VARCHAR) + ', '
            WHEN ty.name = 'date' THEN 
                '''' + CONVERT(VARCHAR, DATEADD(DAY, ABS(CHECKSUM(NEWID())) % 73050, '1947-01-01'), 23) + ''', '
            WHEN ty.name = 'datetime' THEN 
                '''' + CONVERT(VARCHAR, DATEADD(SECOND, ABS(CHECKSUM(NEWID())) % 86400, DATEADD(DAY, ABS(CHECKSUM(NEWID())) % 73050, '1947-01-01')), 120) + ''', '
            WHEN ty.name = 'smalldatetime' THEN 
                '''' + CONVERT(VARCHAR, DATEADD(MINUTE, ABS(CHECKSUM(NEWID())) % 1440, DATEADD(DAY, ABS(CHECKSUM(NEWID())) % 73050, '1947-01-01')), 120) + ''', '
            WHEN ty.name = 'datetime2' THEN 
                '''' + CONVERT(VARCHAR, DATEADD(SECOND, ABS(CHECKSUM(NEWID())) % 86400, DATEADD(DAY, ABS(CHECKSUM(NEWID())) % 73050, '1947-01-01')), 121) + ''', '
			WHEN ty.name IN ('char', 'varchar', 'nchar', 'nvarchar', 'text', 'ntext') THEN 
				'''' + LEFT(REPLACE(NEWID(), '-', ''), 15) + ''', '
      --     WHEN ty.name IN ('char', 'varchar', 'nchar', 'nvarchar', 'text', 'ntext') THEN 
			   --'''' + 
			   --CASE ABS(CHECKSUM(NEWID()) % 3)
			   --    WHEN 0 THEN 'User' + CAST(ABS(CHECKSUM(NEWID()) % 1000) AS VARCHAR)
			   --    WHEN 1 THEN 'abc' + CAST(ABS(CHECKSUM(NEWID()) % 1000) AS VARCHAR)
			   --    ELSE 'xyz' + CAST(ABS(CHECKSUM(NEWID()) % 1000) AS VARCHAR)
			   --END + ''', '
            ELSE 'NULL, '
        END
    FROM sys.columns c
    JOIN sys.types ty ON c.user_type_id = ty.user_type_id
    JOIN sys.tables t ON c.object_id = t.object_id
    LEFT JOIN sys.computed_columns cc ON c.object_id = cc.object_id AND c.column_id = cc.column_id
    WHERE t.name = @TableName
      AND c.is_identity = 0
      AND cc.name IS NULL
      AND c.name <> 'RecordId'; -- Ensure we skip value generation for RecordId

		
	    SET @Row = LEFT(@Row, LEN(@Row) - 1);
	    SET @MainScript =  CONCAT(@InsertSQL ,CHAR(13), @Row, ')');-- @Row

		EXEC sp_executesql  @MainScript

		SET @Row = '';
		PRINT Concat(@i, ' Data Inserted')

    SET @i += 1;
END


--PRINT @MainScript

