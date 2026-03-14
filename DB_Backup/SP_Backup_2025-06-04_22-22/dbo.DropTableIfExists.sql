CREATE PROCEDURE [dbo].[DropTableIfExists]

    @TableName NVARCHAR(128),

    @OutputMessage NVARCHAR(255) OUTPUT

AS

BEGIN

    SET NOCOUNT ON;



    DECLARE @SQL NVARCHAR(MAX);

	DECLARE @SQL2 NVARCHAR(MAX);

	DECLARE @ClientFormName VARCHAR(MAX) = @TableName;



	SET @TableName = (Select FormName from FormCSS where ClientFormName = @ClientFormName)



	DECLARE @FormCode VARCHAR(MAX) = (Select FormCode from FormCSS where ClientFormName = @ClientFormName)



	DECLARE @AttachmentCheck VARCHAR(MAX) = (SELECT TableName FROM FormFieldsInformation WHERE AttachedTable = @TableName)

	IF @AttachmentCheck is null

    BEGIN

		

		BEGIN TRY





        SET @SQL = 'DROP TABLE ' + QUOTENAME(@TableName);



        EXEC sp_executesql @SQL;



		SET @SQL2 = 'Delete FormCSS where FormCode='''+ @FormCode + '''';



        EXEC sp_executesql @SQL2;



		SET @SQL2 = 'Delete FormGridTableInfo where FormCode='''+ @FormCode + '''';



        EXEC sp_executesql @SQL2;



		SET @SQL2 = 'Delete ImagesData where FormCode='''+ @FormCode + '''';



        EXEC sp_executesql @SQL2;



        -- Correct the deletion query for FormFieldsInformation table

        SET @SQL = 'DELETE FROM FormFieldsInformation WHERE FormCode='''+ @FormCode + '''';

        EXEC sp_executesql @SQL, N'@TableName NVARCHAR(128)', @TableName;



        SET @OutputMessage = 'Success : Table ' + @ClientFormName + ' has been dropped.';

			END TRY

		BEGIN CATCH

		    SET @OutputMessage = 'Error :' + ERROR_MESSAGE()

		END CATCH

    END



	IF @AttachmentCheck is not null 

	BEGIN

	   SET @OutputMessage = 'Error : Table is attached with this ( ' + @AttachmentCheck + ' ) Form';

	END



    --ELSE

    --BEGIN

    --    SET @OutputMessage = 'Error : Table ' + @TableName + ' does not exist.';

    --END

END;

GO

