CREATE PROCEDURE [dbo].[UpdateEmailStatus]

    @Method NVARCHAR(128),

	@EmailId NVARCHAR(128),

    @RecordId UNIQUEIDENTIFIER NULL,

    @Status NVARCHAR(128),

    @RetryCount INT,

    @OutputMessage NVARCHAR(255) OUTPUT

AS

BEGIN

    SET NOCOUNT ON;



    -- Validate input parameters

    --IF (@Status IS NULL OR @Status = '') OR (@EmailId IS NULL AND @RecordId IS NULL)

    --BEGIN

    --    SET @OutputMessage = 'Invalid input parameters. Ensure EmailId or RecordId and Status are provided.'

    --    RETURN -1; -- Indicate failure due to invalid inputs

    --END



    ---- Declare a variable to store the number of affected rows

    DECLARE @RowsAffected INT;



	IF @Method = 'Update-Delivered-Email' 

    BEGIN

    ----    -- Update by EmailId

       UPDATE EmailJobs  SET [Status] = 'Delivered' , [SentTime]=GETUTCDATE()  WHERE RecipientEmail = @EmailId;

    END



    ---- Update the status based on provided input

    IF @Method = 'Update-Bounce-Email' 

    BEGIN

    ----    -- Update by EmailId

       UPDATE EmailJobs  SET [Status] = @Status , [SentTime]=GETUTCDATE()  WHERE RecipientEmail = @EmailId AND [Status] = 'Processing';

    END



    IF @Method = 'First' 

    BEGIN

        -- Update by RecordId

        UPDATE EmailJobs SET [Status] = @Status, [ScheduledTime]=GETUTCDATE(),  [RetryCount] = @RetryCount  WHERE RecordId = @RecordId;

    END



    -- Get the number of affected rows

    SET @RowsAffected = @@ROWCOUNT;



    -- Set the output message based on the result

    IF @RowsAffected > 0

    BEGIN

        SET @OutputMessage = CAST(@RowsAffected AS NVARCHAR(10)) + ' row(s) updated.';

    END

    ELSE

    BEGIN

        SET @OutputMessage = 'No rows were updated.';

    END



    RETURN @RowsAffected; -- Return the number of rows affected

END;

GO

