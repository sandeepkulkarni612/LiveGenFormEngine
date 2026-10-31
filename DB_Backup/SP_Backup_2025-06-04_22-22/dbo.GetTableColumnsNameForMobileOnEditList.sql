CREATE PROCEDURE [dbo].[GetTableColumnsNameForMobileOnEditList]

    @TableName NVARCHAR(128)

AS

BEGIN

    SET NOCOUNT ON;



    DECLARE @sql NVARCHAR(MAX);

	
	-- Handle table name formatting
	SET @TableName = REPLACE(@TableName, ' ', '');



	 IF CHARINDEX(' ', @TableName) > 0
        BEGIN
            -- Replace spaces with empty string and concatenate with 'FormData'
            SET @TableName = CONCAT('', REPLACE(@TableName, ' ', ''));
        END
        ELSE
        BEGIN
            -- 
Just concatenate with 'FormData' if no space is found
            SET @TableName = CONCAT('', @TableName);
        END



		SET @sql = 'Select DataListColumnForMobileOnEdit from FormCSS where FormName = @TableName'



    EXEC sp_executesql @sql, N'@TableName NVARCHAR(MAX)', @TableName;



END



GO

