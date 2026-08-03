// using System.ComponentModel;
// using System.Reflection;
// using System;
// namespace LiveGenFormEngineServer.Enum
// {

//     //public enum DBProcessStatus
//     //{
//     //    [StatusMetadata("Unknown status.", "UNKNOWN")]
//     //    Unknown = 0,

//     //    [StatusMetadata("Operation performed successfully.", "SUCCESS")]
//     //    Success = 1,

//     //    [StatusMetadata("Operation failed due to an error.", "ERROR")]
//     //    Failure = 2,

//     //    [StatusMetadata("Operation completed with warnings.", "WARNING")]
//     //    Warning = 3,

//     //    [StatusMetadata("Validation failed.", "VALIDATION")]
//     //    ValidationError = 4,

//     //    [StatusMetadata("Unauthorized access.", "UNAUTHORIZED")]
//     //    Unauthorized = 5,

//     //    [StatusMetadata("Record not found.", "NOT_FOUND")]
//     //    NotFound = 6
//     //}

//     //[AttributeUsage(AttributeTargets.Field, AllowMultiple = false)]
//     //public class StatusMetadataAttribute : Attribute
//     //{
//     //    public string Description { get; }
//     //    public string Code { get; }

//     //    public StatusMetadataAttribute(string description, string code)
//     //    {
//     //        Description = description;
//     //        Code = code;
//     //    }
//     //}
// }

// /*
//  * 
 
// SET @ResultStatus = 'SUCCESS';
// SET @ResultMessage = 'Operation performed successfully.';
// SET @ResultId = NULL;
// SET @ResultGuid = NULL;


// SET @ResultStatus = 'ERROR';
// SET @ResultMessage = 'Operation failed due to an error.';
// SET @ResultId = NULL;
// SET @ResultGuid = NULL;




// Common SP Structure


// CREATE PROCEDURE [dbo].[usp_CommonOperation]
//     @InputParam1 NVARCHAR(100),
//     @InputParam2 INT
//     -- Add other input parameters as needed
// AS
// BEGIN
//     SET NOCOUNT ON;

//     DECLARE 
//         @ResultId INT = NULL,
//         @ResultGuid UNIQUEIDENTIFIER = NEWID(),
//         @ResultStatus NVARCHAR(50) = 'FAILURE',
//         @ResultMessage NVARCHAR(MAX) = 'Unknown error occurred.';

//     BEGIN TRY
//         -- === Your business logic here ===
//         -- Example: INSERT, UPDATE, etc.

        
//         INSERT INTO YourTable (Column1, Column2)
//         VALUES (@InputParam1, @InputParam2);

//         SET @ResultId = SCOPE_IDENTITY();
        

//         --Simulated success
//         SET @ResultId = 101;
//         SET @ResultStatus = 'SUCCESS';
//         SET @ResultMessage = 'Operation completed successfully.';
        
//         END TRY
//             BEGIN CATCH
//                 SET @ResultStatus = 'FAILURE';
//         SET @ResultMessage = ERROR_MESSAGE();
//         SET @ResultGuid = NULL;
//         SET @ResultId = NULL;
//         END CATCH
        
//             -- === Final consistent return for UI/Web ===
//             SELECT 
//                 @ResultId AS ResultId,
//             CONVERT(NVARCHAR(50), @ResultGuid) AS ResultGuid,
//             @ResultStatus AS ResultStatus,
//             @ResultMessage AS ResultMessage;
//         END


// */




